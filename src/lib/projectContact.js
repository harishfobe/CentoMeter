import { notifyAgent } from "./agentStore";
import { fetchProjectContact } from "./backend";

const known = new Map();

/** Opens the builder's own number; sample projects have none. */
export async function contactProject(project, kind) {
  let numbers = project;
  if (project.live) {
    try {
      // Asked for on tap: the server checks the login and a daily limit.
      if (!known.has(project.id))
        known.set(project.id, await fetchProjectContact(project.id));
      numbers = known.get(project.id) || {};
    } catch (error) {
      notifyAgent(error.message);
      return;
    }
  }
  const number = kind === "call" ? numbers.phone : numbers.whatsapp;
  if (!number) {
    notifyAgent(
      project.live
        ? "No phone number is listed for this project."
        : "Sample project. No phone number is listed yet.",
    );
    return;
  }
  if (kind === "call") {
    window.location.assign(`tel:+91${number}`);
    return;
  }
  const url =
    `https://wa.me/91${number}?text=` +
    encodeURIComponent(`Hi, I am interested in ${project.name} on CentoMeter.`);
  // Phones block new tabs opened after a wait; go there directly instead.
  const tab = window.open(url, "_blank");
  if (tab) tab.opener = null;
  else window.location.assign(url);
}

/** Numbers belong to the person who was logged in when they were shown. */
export const forgetProjectContacts = () => known.clear();
