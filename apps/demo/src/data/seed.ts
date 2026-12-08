import { addDays, createRandom } from "./random";
import { TODAY } from "./today";
import type {
  ChatMessage,
  Customer,
  Invoice,
  NotificationSettings,
  Profile,
  TeamMember,
  Transaction,
  TransactionKind,
} from "./types";

const SEED = 20261120;
const INVOICE_COUNT = 40;
const TRANSACTION_COUNT = 1000;

const COMPANIES = [
  ["Harbor & Pine", "Lena Ortiz", "lena@harborpine.com", "United States"],
  ["Copperleaf Studio", "Tomas Berg", "tomas@copperleaf.io", "Sweden"],
  ["Bluefin Logistics", "Priya Natarajan", "priya@bluefin.co", "India"],
  ["Marlow Analytics", "Owen Marlow", "owen@marlow.ai", "United Kingdom"],
  ["Kestrel Health", "Aiko Tanaka", "aiko@kestrelhealth.jp", "Japan"],
  ["Northgate Foods", "Sam Okafor", "sam@northgatefoods.com", "Nigeria"],
  ["Vireo Energy", "Clara Weiss", "clara@vireo.de", "Germany"],
  ["Saltwind Media", "Diego Ramos", "diego@saltwind.mx", "Mexico"],
  ["Alder Robotics", "Hannah Cole", "hannah@alder.dev", "Canada"],
  ["Quillfield Legal", "Marc Dubois", "marc@quillfield.fr", "France"],
  ["Ember Coffee Co.", "Noor Haddad", "noor@embercoffee.com", "United Arab Emirates"],
  ["Tidewater Travel", "Jonas Lind", "jonas@tidewater.no", "Norway"],
] as const;

const TRANSACTION_DESCRIPTIONS: Record<TransactionKind, readonly string[]> = {
  payment: ["Card payment", "Bank transfer", "ACH payment", "Wire transfer"],
  refund: ["Refund issued", "Partial refund"],
  fee: ["Processing fee", "Currency conversion fee", "Monthly platform fee"],
  payout: ["Payout to operating account", "Payout to savings"],
};

const ACCOUNTS = ["Operating", "Savings", "Payroll", "Card clearing"] as const;

const KINDS: readonly TransactionKind[] = [
  "payment",
  "payment",
  "payment",
  "payment",
  "payment",
  "refund",
  "fee",
  "fee",
  "payout",
];

export function seedCustomers(): Customer[] {
  return COMPANIES.map(([company, name, email, country], index) => ({
    id: `cus_${String(index + 1).padStart(3, "0")}`,
    name,
    email,
    company,
    country,
    createdOn: addDays(TODAY, -400 + index * 23),
  }));
}

export function seedInvoices(customers: Customer[]): Invoice[] {
  const random = createRandom(SEED);

  return Array.from({ length: INVOICE_COUNT }, (_, index) => {
    const issuedOn = addDays(TODAY, -90 + index * 2);
    const dueOn = addDays(issuedOn, random.pick([14, 30, 30, 45]));
    const pastDue = dueOn < TODAY;
    const paid = pastDue ? random.next() < 0.6 : random.next() < 0.25;

    return {
      id: String(1001 + index),
      number: `INV-${1001 + index}`,
      customerId: random.pick(customers).id,
      amount: random.int(18, 960) * 25,
      issuedOn,
      dueOn,
      status: paid ? "paid" : "open",
      note: "",
    };
  });
}

export function seedTransactions(): Transaction[] {
  const random = createRandom(SEED + 1);

  return Array.from({ length: TRANSACTION_COUNT }, (_, index) => {
    const kind = random.pick(KINDS);
    const cents = random.int(500, 480000);
    const sign = kind === "payment" ? 1 : -1;
    const amount = kind === "fee" ? -Math.round(cents / 40) / 100 : (sign * cents) / 100;

    return {
      id: `txn_${String(index + 1).padStart(4, "0")}`,
      date: addDays(TODAY, -Math.floor(index / 5)),
      description: random.pick(TRANSACTION_DESCRIPTIONS[kind]),
      kind,
      account: random.pick(ACCOUNTS),
      amount,
    };
  });
}

export function seedTeam(): TeamMember[] {
  return [
    { id: "usr_1", name: "Maya Chen", email: "maya@tallyhouse.app", role: "owner", lastActive: TODAY },
    { id: "usr_2", name: "Rafael Souza", email: "rafael@tallyhouse.app", role: "admin", lastActive: addDays(TODAY, -1) },
    { id: "usr_3", name: "Ines Moreau", email: "ines@tallyhouse.app", role: "member", lastActive: addDays(TODAY, -3) },
    { id: "usr_4", name: "Kwame Asante", email: "kwame@tallyhouse.app", role: "member", lastActive: addDays(TODAY, -8) },
    { id: "usr_5", name: "Elif Yilmaz", email: "elif@tallyhouse.app", role: "member", lastActive: addDays(TODAY, -21) },
  ];
}

export function seedProfile(): Profile {
  return {
    name: "Maya Chen",
    email: "maya@tallyhouse.app",
    password: "",
    cardNumber: "4242 4242 4242 4242",
  };
}

export function seedNotificationSettings(): NotificationSettings {
  return {
    email: { weeklyDigest: true, deployFailures: true, invoicePaid: true, newCustomer: false },
    slack: { weeklyDigest: false, deployFailures: true, invoicePaid: false, newCustomer: true },
  };
}

export function seedChat(): ChatMessage[] {
  return [
    {
      id: "msg_1",
      author: "support",
      text: "Hi Maya, this is Jordan from Tallyhouse support. How can I help today?",
      sentAt: `${TODAY}T09:02:00Z`,
    },
  ];
}
