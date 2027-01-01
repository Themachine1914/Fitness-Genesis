import { Archivo } from "next/font/google";
import { Bascula } from "@/components/muestras/bascula";

const archivo = Archivo({ subsets: ["latin"], axes: ["wdth"], variable: "--font-archivo" });

export const metadata = { title: "Muestra: Báscula · Bitácora" };

export default function Page() {
  return (
    <div className={archivo.variable}>
      <Bascula />
    </div>
  );
}
