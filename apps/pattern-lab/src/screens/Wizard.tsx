import { useState } from "react"
import { useForm } from "react-hook-form"
import { lab, same, type ScreenInfo } from "../lab.ts"
import { Screen } from "../Screen.tsx"

const ID = "wizard"
const STEPS = ["Account", "Details", "Review"]

type Values = { fullName: string; email: string; birthDate: string; phone: string }

const STEP_FIELDS: (keyof Values)[][] = [["fullName", "email"], ["birthDate", "phone"], []]

const info: Omit<ScreenInfo, "path"> = {
  id: ID,
  pattern: 10,
  patternName: "Multi-step wizard with validation",
  library: "react-hook-form 7",
  title: "Sign up",
  summary: "A three-step react-hook-form wizard: Next validates the step's fields and shows the errors under them; the date must be DD/MM/YYYY, which the field only says once it fails.",
  cases: [
    {
      id: "complete",
      library: "react-hook-form, linear steps",
      task: "Sign up as Ada Lovelace, ada@example.com, born 1990-04-12, phone 555-0100, and submit.",
      check: (s) =>
        same(s.submitted, { fullName: "Ada Lovelace", email: "ada@example.com", birthDate: "12/04/1990", phone: "555-0100" }, "Submitted values"),
    },
  ],
}

function Wizard() {
  const [step, setStep] = useState(0)
  const { register, handleSubmit, trigger, getValues, formState } = useForm<Values>({ mode: "onSubmit" })
  const { errors } = formState

  const next = async () => {
    if (await trigger(STEP_FIELDS[step])) setStep(step + 1)
  }

  return (
    <Screen title={info.title} summary={info.summary}>
      <ol className="stepper">
        {STEPS.map((name, index) => (
          <li key={name} aria-current={index === step ? "step" : undefined} className={index === step ? "current" : ""}>
            {index + 1}. {name}
          </li>
        ))}
      </ol>
      <form className="stack narrow" onSubmit={handleSubmit((values) => lab.report(ID, { submitted: values }))} noValidate>
        {step === 0 ? (
          <>
            <label className="field">
              Full name
              <input {...register("fullName", { required: "Enter your full name" })} aria-invalid={errors.fullName ? true : undefined} />
              {errors.fullName ? <span className="error">{errors.fullName.message}</span> : null}
            </label>
            <label className="field">
              Email
              <input
                type="email"
                {...register("email", { required: "Enter your email", pattern: { value: /^[^@\s]+@[^@\s]+\.[^@\s]+$/, message: "Enter a valid email" } })}
                aria-invalid={errors.email ? true : undefined}
              />
              {errors.email ? <span className="error">{errors.email.message}</span> : null}
            </label>
          </>
        ) : null}
        {step === 1 ? (
          <>
            <label className="field">
              Date of birth
              <input
                {...register("birthDate", { required: "Enter your date of birth", pattern: { value: /^\d{2}\/\d{2}\/\d{4}$/, message: "Use DD/MM/YYYY" } })}
                aria-invalid={errors.birthDate ? true : undefined}
              />
              {errors.birthDate ? <span className="error">{errors.birthDate.message}</span> : null}
            </label>
            <label className="field">
              Phone
              <input {...register("phone", { required: "Enter a phone number" })} aria-invalid={errors.phone ? true : undefined} />
              {errors.phone ? <span className="error">{errors.phone.message}</span> : null}
            </label>
          </>
        ) : null}
        {step === 2 ? (
          <dl className="review">
            <dt>Full name</dt>
            <dd>{getValues("fullName")}</dd>
            <dt>Email</dt>
            <dd>{getValues("email")}</dd>
            <dt>Date of birth</dt>
            <dd>{getValues("birthDate")}</dd>
            <dt>Phone</dt>
            <dd>{getValues("phone")}</dd>
          </dl>
        ) : null}
        <div className="row">
          {step > 0 ? (
            <button type="button" className="outline" onClick={() => setStep(step - 1)}>
              Back
            </button>
          ) : null}
          {step < 2 ? (
            <button type="button" className="primary" onClick={next}>
              Next
            </button>
          ) : (
            <button type="submit" className="primary">
              Submit
            </button>
          )}
        </div>
      </form>
    </Screen>
  )
}

export { info, Wizard as Component }
