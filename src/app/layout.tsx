import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata={title:"Fullstack Academy | Learn by building",description:"A guided full-stack development path from your first HTML page to production applications."};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en"><body>{children}</body></html>}
