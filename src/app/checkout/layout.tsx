import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Secure Checkout · FEATHERS",
  description:
    "Review your badminton equipment order, delivery address, GST details and payment method.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function CheckoutLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
