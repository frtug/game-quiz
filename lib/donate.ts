// Ways to support QuizCast. Same payment handles as Realm Archive (dbd.cabon.in).
export const DONATE = {
  upi: {
    id: "sharma.abhi3199@oksbi",
    name: "QuizCast",
    // Scannable code, hosted by Realm Archive.
    qr: "https://dbd.cabon.in/donate/upi-qr.jpg",
  },
  paypal: {
    url: "https://www.paypal.com/ncp/payment/2294CFDW63MUQ",
    qr: "https://dbd.cabon.in/donate/paypal-qr.png",
  },
  buyMeACoffee: "https://buymeacoffee.com/sharmaabhin",
};

export function upiLink(): string {
  return `upi://pay?pa=${DONATE.upi.id}&pn=${encodeURIComponent(DONATE.upi.name)}&cu=INR`;
}
