// One list of record-keeping solution providers, shared by Financial Analysis (Records)
// and Adoption and Efficiency. `helpsWith` holds the Records item ids each one supports.
export const RECORD_PROVIDERS = [
  {
    id: "good-agriculture",
    name: "Good Agriculture",
    kind: "Solution provider",
    what: "Bookkeeping built for farms, so income, expenses and loans land in one set of books.",
    helpsWith: ["income", "balance", "debt", "budget"],
  },
  {
    id: "gripp",
    name: "Gripp",
    kind: "Solution provider",
    what: "Farm records and field data in one place, ready for the numbers this module needs.",
    helpsWith: ["inventory", "income"],
  },
  {
    id: "emergent-connext",
    name: "Emergent Connext",
    kind: "Solution provider",
    what: "Connects the farm's scattered records so a lender or advisor sees one picture.",
    helpsWith: ["balance", "debt"],
  },
];

export const providersFor = (itemId) => RECORD_PROVIDERS.filter((p) => p.helpsWith.includes(itemId));
