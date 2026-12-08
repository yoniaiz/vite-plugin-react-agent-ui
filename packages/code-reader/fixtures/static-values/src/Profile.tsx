import { ColorSwatches, DatePickerInput, NumberInput, PasswordInput, Select, Slider, Textarea, TextInput } from "ui-kit";
import { COUNTRIES } from "./data";

export function Profile() {
  return (
    <form>
      <TextInput label="Name" />
      <PasswordInput label="Password" />
      <NumberInput label="Age" />
      <Textarea label="Bio" />
      <DatePickerInput label="Birthday" />
      <Select label="Country" data={COUNTRIES} />
      <Slider label="Volume" />
      <ColorSwatches label="Accent color" value="blue" onChange={() => {}} />
    </form>
  );
}
