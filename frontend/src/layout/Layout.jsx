import { Link, Outlet } from "react-router-dom";

export default function Layout() {
  return (
    <>
      <header className="border-b p-4">
        <Link to="/" className="text-xl font-bold">TicketHub</Link>
      </header>
      <main className="mx-auto mt-12 max-w-sm space-y-4 p-4">
        <Outlet />
      </main>
    </>
  );
}
