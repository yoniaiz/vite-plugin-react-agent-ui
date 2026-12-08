import { FormControl as MuiFormControl, Input, InputLabel, RadioGroup, Select, Switch } from "form-kit";
import { FormControl, FormDescription, FormItem, FormLabel } from "./ui/form";

export function Settings() {
  return (
    <form>
      <h1>Settings</h1>
      <FormItem className="row">
        <div>
          <FormLabel>Communication emails</FormLabel>
          <FormDescription>Receive emails about your account activity.</FormDescription>
        </div>
        <FormControl>
          <Switch checked onCheckedChange={() => {}} />
        </FormControl>
      </FormItem>
      <FormItem className="row">
        <FormControl>
          <Switch checked={false} />
        </FormControl>
        <FormLabel>Security emails</FormLabel>
      </FormItem>
      <FormItem>
        <FormLabel>Notify me about</FormLabel>
        <FormControl>
          <RadioGroup.Root onValueChange={() => {}}>
            <FormItem>
              <FormControl>
                <RadioGroup.Item value="all" />
              </FormControl>
              <FormLabel>All new messages</FormLabel>
            </FormItem>
            <FormItem>
              <FormControl>
                <RadioGroup.Item value="none" />
              </FormControl>
              <FormLabel>Nothing</FormLabel>
            </FormItem>
          </RadioGroup.Root>
        </FormControl>
      </FormItem>
      <MuiFormControl>
        <InputLabel>Age group</InputLabel>
        <Select value="adult" onChange={() => {}} />
      </MuiFormControl>
      <Input.Wrapper label="Nickname">
        <Input value="" onChange={() => {}} />
      </Input.Wrapper>
      <div>
        <FormLabel>Loose label</FormLabel>
        <Switch />
        <Switch />
      </div>
    </form>
  );
}
