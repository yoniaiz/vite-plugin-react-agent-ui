import { Admin, Resource } from "react-admin";
import { BrowserRouter } from "react-router";

const BookList = () => <h2>Books</h2>;

export const App = () => (
  <BrowserRouter>
    <Admin>
      <Resource name="books" list={BookList} />
    </Admin>
  </BrowserRouter>
);
