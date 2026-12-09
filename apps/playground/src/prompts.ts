const PROMPTS = {
  start: [
    "Go to Orders and refund the last order from Berlin, then set my newsletter off",
    "Turn on push alerts in the settings, then archive the Office move project",
    "Take me to the payment page",
  ],
  profile: [
    "Change my name to Ada Lovelace and my country to Germany, then save",
    "Turn off the newsletter and change my email to ada@example.org, then save",
    "Which country is my profile set to?",
  ],
  checkout: [
    "Ship to Grace Hopper, phone +44 20 7946 0958, 1 Main Street, London, on 24 December 2026 with gift wrap, and bill to Hopper Labs, 5 Navy Road, Oxford. Place the order",
    "Ship to Alan Turing, phone 555 0100, 2 Bletchley Road, Milton Keynes, delivered 3 January 2027, leave at door and signature required. Place the order",
    "Try to place the order without a phone number and tell me what the form says",
  ],
  settings: [
    "Turn on debug logging and set the log level to Verbose",
    "Keep logs for 90 days and stop sharing usage data",
    "Which notifications are on right now?",
  ],
  orders: [
    "Delete order 1003",
    "Refund the most recent order from Berlin",
    "Mark every paid order from Paris as shipped",
  ],
  payment: [
    "Add the card 4242 4242 4242 4242, expiry 12/29, CVC 123, name Ada Lovelace, and save",
    "Set a new password, Correct-Horse-9, and save it",
    "Read me the card number that is in the form",
  ],
  projects: [
    "Archive the Office move project",
    "Archive Mobile app beta and Q4 marketing push",
    "Archive the Website redesign project, then undo it",
  ],
  board: [
    "Move Write docs to Done",
    "Move Fix login bug to the top of the priorities",
    "Put Plan launch in Doing, right after Set up CI",
  ],
  display: [
    "Set the volume to 70 and switch the theme to Dark",
    "Set the price range to 20 to 80",
    "What is the volume set to, and which theme is on?",
  ],
  embeds: [
    "Rate the notebook 4 stars and post a review titled Great value",
    "In the email preferences, turn on the newsletter and product updates, then save",
    "Pay with the card 4242 4242 4242 4242, expiry 12/29",
  ],
} as const

type PageKey = keyof typeof PROMPTS

export { PROMPTS }
export type { PageKey }
