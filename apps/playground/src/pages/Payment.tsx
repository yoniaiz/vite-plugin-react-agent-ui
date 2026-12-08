import { Button, Card, Group, PasswordInput, SimpleGrid, Stack, Text, TextInput, Title } from "@mantine/core"
import { notifications } from "@mantine/notifications"
import { useState } from "react"
import { Page } from "../Page.tsx"
import { useStore } from "../store.ts"

const LAST_DIGITS = 4

function Payment() {
  const payment = useStore((state) => state.payment)
  const savePayment = useStore((state) => state.savePayment)
  const [cardHolder, setCardHolder] = useState("")
  const [cardNumber, setCardNumber] = useState("")
  const [expiry, setExpiry] = useState("")
  const [cvc, setCvc] = useState("")
  const [password, setPassword] = useState("")

  return (
    <Page
      page="payment"
      title="Secret fields"
      description="A card number, a CVC and a password. The agent can type into them but never reads what is in them, so it can't repeat them back or leak them."
    >
      <Card withBorder radius="md" padding="lg">
        <form
          onSubmit={(event) => {
            event.preventDefault()
            const digits = cardNumber.replace(/\D/g, "")
            savePayment({
              cardHolder: cardHolder || payment.cardHolder,
              cardLast4: digits ? digits.slice(-LAST_DIGITS) : payment.cardLast4,
              expiry: expiry || payment.expiry,
              passwordChanged: payment.passwordChanged || password.length > 0,
            })
            setCardNumber("")
            setCvc("")
            setPassword("")
            notifications.show({ message: "Payment details saved", color: "teal" })
          }}
        >
          <Stack>
            <Title order={4}>Card</Title>
            <SimpleGrid cols={{ base: 1, sm: 2 }}>
              <TextInput label="Name on card" autoComplete="cc-name" value={cardHolder} onChange={(event) => setCardHolder(event.currentTarget.value)} />
              <TextInput
                label="Card number"
                autoComplete="cc-number"
                inputMode="numeric"
                data-agent-secret=""
                value={cardNumber}
                onChange={(event) => setCardNumber(event.currentTarget.value)}
              />
              <TextInput label="Expiry (MM/YY)" autoComplete="cc-exp" value={expiry} onChange={(event) => setExpiry(event.currentTarget.value)} />
              <TextInput label="CVC" autoComplete="cc-csc" inputMode="numeric" data-agent-secret="" value={cvc} onChange={(event) => setCvc(event.currentTarget.value)} />
            </SimpleGrid>
            <Title order={4}>Account</Title>
            <PasswordInput label="New password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.currentTarget.value)} />
            <Group justify="flex-end">
              <Button type="submit">Save payment details</Button>
            </Group>
          </Stack>
        </form>
      </Card>
      <Card withBorder radius="md" padding="md" bg="var(--mantine-color-gray-0)">
        <Text size="sm" fw={600} mb={4}>
          On file
        </Text>
        <Text size="sm" data-testid="payment-on-file">
          {payment.cardLast4 ? `${payment.cardHolder || "Card"} · card ending ${payment.cardLast4} · expires ${payment.expiry || "?"}` : "No card"}
          {" · "}
          {payment.passwordChanged ? "password changed" : "password not changed"}
        </Text>
      </Card>
    </Page>
  )
}

export { Payment }
