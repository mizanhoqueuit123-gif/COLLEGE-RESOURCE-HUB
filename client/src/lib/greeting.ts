export function greetingName(name?: string | null) {
  const safeName = name?.replace(/\s+/g, " ").trim();
  return safeName || "Explorer";
}

export function welcomeGreeting(name?: string | null) {
  return `Welcome back, ${greetingName(name)}.`;
}
