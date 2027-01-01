import { Courier_Prime } from "next/font/google";
import { Cuenta } from "@/components/muestras/cuenta";

const courier = Courier_Prime({ subsets: ["latin"], weight: ["400", "700"], variable: "--font-courier" });

export const metadata = { title: "Muestra: Cuenta · Bitácora" };

export default function Page() {
  return (
    <div className={courier.variable}>
      <Cuenta />
    </div>
  );
}
