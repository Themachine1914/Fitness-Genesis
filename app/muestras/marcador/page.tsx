import { Big_Shoulders, Instrument_Sans } from "next/font/google";
import { Marcador } from "@/components/muestras/marcador";

const board = Big_Shoulders({ subsets: ["latin"], weight: ["600", "800", "900"], variable: "--font-board" });
const body = Instrument_Sans({ subsets: ["latin"], variable: "--font-body" });

export const metadata = { title: "Muestra: Marcador · Bitácora" };

export default function Page() {
  return (
    <div className={`${board.variable} ${body.variable}`}>
      <Marcador />
    </div>
  );
}
