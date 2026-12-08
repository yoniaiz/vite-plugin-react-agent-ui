import { Button } from "../../components/Button";
import { Field } from "../../components/Field";

export function Profile() {
  return (
    <form aria-label="Profile">
      <Field label="Display name" name="displayName" />
      <label>
        Email
        <input type="email" name="email" />
      </label>
      <Button type="submit">Save profile</Button>
    </form>
  );
}
