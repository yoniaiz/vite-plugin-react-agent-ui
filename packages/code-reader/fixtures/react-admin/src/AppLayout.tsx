import type { ReactNode } from "react";
import { Layout } from "react-admin";
import { Link } from "react-router";

export const AppLayout = ({ children }: { children?: ReactNode }) => (
  <Layout>
    <nav>
      <Link to="/posters">Posters</Link>
    </nav>
    {children}
  </Layout>
);
