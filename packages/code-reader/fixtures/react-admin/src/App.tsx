import { Admin, CustomRoutes, Resource } from "react-admin";
import { Route } from "react-router";
import { AppLayout } from "./AppLayout";
import { Dashboard } from "./Dashboard";
import posters from "./posters";
import reviews from "./reviews";
import { CustomerEdit, CustomerList, CustomerShow } from "./customers";
import { Login, Welcome, Segments, ReviewHistory } from "./pages";

export const App = () => (
  <Admin dashboard={Dashboard} layout={AppLayout} loginPage={Login}>
    <CustomRoutes>
      <Route path="/segments" element={<Segments />} />
    </CustomRoutes>
    <CustomRoutes noLayout>
      <Route path="/welcome" element={<Welcome />} />
    </CustomRoutes>
    <Resource name="customers" list={CustomerList} edit={CustomerEdit} show={<CustomerShow />} />
    <Resource name="posters" {...posters} />
    <Resource name="reviews" {...reviews}>
      <Route path=":id/history" element={<ReviewHistory />} />
    </Resource>
  </Admin>
);
