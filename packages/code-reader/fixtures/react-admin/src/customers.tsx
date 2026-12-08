import { Datagrid, List, SimpleForm, TextField, TextInput } from "react-admin";

export const CustomerList = () => (
  <List>
    <h2>Customers</h2>
    <Datagrid>
      <TextField source="name" label="Name" />
    </Datagrid>
  </List>
);

export const CustomerEdit = () => (
  <SimpleForm>
    <label>
      Email <input name="email" />
    </label>
  </SimpleForm>
);

export const CustomerShow = () => <h2>Customer details</h2>;
