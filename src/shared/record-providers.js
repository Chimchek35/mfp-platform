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
];

export const providersFor = (itemId) => RECORD_PROVIDERS.filter((p) => p.helpsWith.includes(itemId));
