-- Enforce the posting form's limits (src/lib/postingFields.js: priceProblem, areaProblem and
-- the bedroom/bathroom maximums) on the server. Area is always stored in sq ft, whatever unit
-- the person typed. Only new or changed values are checked, so an older listing can still be
-- archived or marked sold.
create function public.check_listing_limits()
returns trigger language plpgsql set search_path = '' as $$
declare
  before public.listings%rowtype;
  open_land boolean := new.type = 'Land'
    or (new.type = 'Commercial' and new.subtype is not distinct from 'Land');
  context_changed boolean;
begin
  if public.is_privileged() then return new; end if;

  if tg_op = 'UPDATE' then
    before.mode := old.mode; before.type := old.type; before.subtype := old.subtype;
    before.price := old.price; before.area := old.area;
    before.beds := old.beds; before.baths := old.baths;
  else
    -- An upsert of an existing row fires the INSERT trigger first; treat it as an edit.
    select l.mode, l.type, l.subtype, l.price, l.area, l.beds, l.baths
      into before.mode, before.type, before.subtype, before.price, before.area,
           before.beds, before.baths
      from public.listings l where l.id = new.id;
  end if;
  context_changed := (new.mode, new.type, new.subtype)
    is distinct from (before.mode, before.type, before.subtype);

  if context_changed or new.price is distinct from before.price then
    if new.mode = 'RENT' then
      if new.price < 500 then
        raise exception 'Enter the full monthly rent, ₹500 or more.' using errcode = '22023';
      elsif new.price > 10000000 then
        raise exception 'Enter a monthly rent of ₹1Cr or less.' using errcode = '22023';
      end if;
    elsif new.price < 10000 then
      raise exception 'Enter the full price, ₹10,000 or more.' using errcode = '22023';
    elsif new.price > 10000000000 then
      raise exception 'Enter a price of ₹1,000Cr or less.' using errcode = '22023';
    end if;
  end if;

  if context_changed or new.area is distinct from before.area then
    if new.area < 20 then
      raise exception 'Enter an area of 20 sq ft or more.' using errcode = '22023';
    elsif open_land and new.area > 43560000 then
      raise exception 'Enter an area of 1,000 acres or less.' using errcode = '22023';
    elsif not open_land and new.area > 10000000 then
      raise exception 'Enter an area of 1,00,00,000 sq ft or less.' using errcode = '22023';
    end if;
  end if;

  if (new.beds is distinct from before.beds and new.beds > 20)
     or (new.baths is distinct from before.baths and new.baths > 20) then
    raise exception 'Enter 20 or fewer bedrooms and bathrooms.' using errcode = '22023';
  end if;
  return new;
end $$;

revoke execute on function public.check_listing_limits() from public, anon, authenticated;

create trigger listings_limits before insert or update on public.listings
for each row execute function public.check_listing_limits();

-- The app now spells this amenity "Power backup" everywhere; match it in the sample listings.
update public.listings
set amenities = array_replace(amenities, 'Power Backup', 'Power backup'),
    features = array_replace(features, 'Power Backup', 'Power backup')
where is_sample and ('Power Backup' = any (amenities) or 'Power Backup' = any (features));
