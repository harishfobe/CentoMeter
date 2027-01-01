import { notifyAgent } from "./agentStore";

/** Opens the builder's own number; sample projects have none. */
export function contactProject(project, kind) {
  const number = kind === "call" ? project.phone : project.whatsapp;
  if (!number) {
    notifyAgent("Sample project. No phone number is listed yet.");
    return;
  }
  const url =
    kind === "call"
      ? `tel:+91${number}`
      : `https://wa.me/91${number}?text=` +
        encodeURIComponent(
          `Hi, I am interested in ${project.name} on CentoMeter.`,
        );
  if (kind === "call") window.location.assign(url);
  else window.open(url, "_blank", "noopener");
}
