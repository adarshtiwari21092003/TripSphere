import type {Metadata} from 'next';
import './globals.css';
export const metadata:Metadata={title:'TripSphere — Find your somewhere',description:'Discover remarkable stays and book your next escape.'};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en"><body>{children}</body></html>}
