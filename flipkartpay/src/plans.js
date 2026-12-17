// Mobile recharge operators + real plan tiers (local reference for the tab).
export const OPERATORS = [
    { key: "airtel", name: "Airtel", icon: "📶" },
    { key: "jio", name: "Jio", icon: "🔵" },
    { key: "vi", name: "Vi", icon: "🟣" },
    { key: "bsnl", name: "BSNL", icon: "🟢" },
];

export const PLAN_CATEGORIES = [
    { key: "topup", label: "Top Up" },
    { key: "data", label: "Data" },
    { key: "fulltt", label: "Full Talktime" },
];

export const plans = {
    airtel: {
        topup: [
            { amount: 10, validity: "N.A.", details: "Talktime ₹7.47" },
            { amount: 50, validity: "N.A.", details: "Talktime ₹40.48" },
            { amount: 100, validity: "N.A.", details: "Talktime ₹81.75" },
        ],
        data: [
            { amount: 149, validity: "28 days", details: "1.5 GB/day + Unlimited Calls" },
            { amount: 299, validity: "28 days", details: "2 GB/day + Unlimited Calls" },
            { amount: 479, validity: "56 days", details: "1.5 GB/day + Unlimited Calls" },
            { amount: 719, validity: "84 days", details: "1.5 GB/day + Unlimited Calls" },
        ],
        fulltt: [{ amount: 500, validity: "N.A.", details: "Full Talktime ₹500" }],
    },
    jio: {
        topup: [
            { amount: 10, validity: "N.A.", details: "Talktime ₹7.47" },
            { amount: 100, validity: "N.A.", details: "Talktime ₹81.75" },
        ],
        data: [
            { amount: 149, validity: "28 days", details: "1.5 GB/day + Unlimited Calls" },
            { amount: 249, validity: "28 days", details: "2 GB/day + Unlimited Calls" },
            { amount: 399, validity: "56 days", details: "1.5 GB/day + Unlimited Calls" },
        ],
        fulltt: [{ amount: 1000, validity: "N.A.", details: "Full Talktime ₹1000" }],
    },
    vi: {
        topup: [
            { amount: 10, validity: "N.A.", details: "Talktime ₹7.47" },
            { amount: 50, validity: "N.A.", details: "Talktime ₹40.48" },
        ],
        data: [
            { amount: 155, validity: "28 days", details: "1 GB/day + Unlimited Calls" },
            { amount: 299, validity: "28 days", details: "2 GB/day + Unlimited Calls" },
        ],
        fulltt: [{ amount: 500, validity: "N.A.", details: "Full Talktime ₹500" }],
    },
    bsnl: {
        topup: [{ amount: 10, validity: "N.A.", details: "Talktime ₹7.47" }],
        data: [{ amount: 151, validity: "28 days", details: "1 GB/day + Unlimited Calls" }],
        fulltt: [{ amount: 110, validity: "N.A.", details: "Full Talktime ₹110" }],
    },
};
