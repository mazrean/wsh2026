import { ChangeEvent, FormEvent, useCallback, useMemo, useState } from "react";

import { AuthFormData } from "@web-speed-hackathon-2026/client/src/auth/types";
import { validate } from "@web-speed-hackathon-2026/client/src/auth/validation";
import { Input } from "@web-speed-hackathon-2026/client/src/components/foundation/Input";
import { FontAwesomeIcon } from "@web-speed-hackathon-2026/client/src/components/foundation/FontAwesomeIcon";
import { Link } from "@web-speed-hackathon-2026/client/src/components/foundation/Link";
import { ModalErrorMessage } from "@web-speed-hackathon-2026/client/src/components/modal/ModalErrorMessage";
import { ModalSubmitButton } from "@web-speed-hackathon-2026/client/src/components/modal/ModalSubmitButton";

interface Props {
  onRequestCloseModal: () => void;
  onSubmit: (values: AuthFormData) => Promise<void>;
}

export const AuthModalPage = ({ onRequestCloseModal, onSubmit }: Props) => {
  const [values, setValues] = useState<AuthFormData>({
    type: "signin",
    username: "",
    name: "",
    password: "",
  });
  const [touched, setTouched] = useState<Partial<Record<keyof AuthFormData, boolean>>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | undefined>();

  const errors = useMemo(() => validate(values), [values]);
  const invalid = Object.keys(errors).length > 0;

  const handleChange = useCallback((field: keyof AuthFormData) => (ev: ChangeEvent<HTMLInputElement>) => {
    setValues((prev) => ({ ...prev, [field]: ev.target.value }));
    setSubmitError(undefined);
  }, []);

  const handleBlur = useCallback((field: keyof AuthFormData) => () => {
    setTouched((prev) => ({ ...prev, [field]: true }));
  }, []);

  const handleToggleType = useCallback(() => {
    setValues((prev) => ({
      ...prev,
      type: prev.type === "signin" ? "signup" : "signin",
    }));
    setTouched({});
    setSubmitError(undefined);
  }, []);

  const handleSubmit = useCallback(async (ev: FormEvent) => {
    ev.preventDefault();
    setSubmitting(true);
    try {
      await onSubmit(values);
    } catch (err: unknown) {
      const message = (err as { message?: string }).message;
      setSubmitError(message || "エラーが発生しました");
    } finally {
      setSubmitting(false);
    }
  }, [onSubmit, values]);

  const renderField = (field: keyof AuthFormData, label: string, opts?: { type?: string; autoComplete?: string; leftItem?: React.ReactNode }) => {
    const isInvalid = touched[field] && errors[field];
    const errorId = `error-${field}`;
    return (
      <div className="flex flex-col gap-y-1">
        <label className="block text-sm" htmlFor={`auth-${field}`}>{label}</label>
        <Input
          id={`auth-${field}`}
          leftItem={opts?.leftItem}
          type={opts?.type}
          autoComplete={opts?.autoComplete}
          value={values[field]}
          onChange={handleChange(field)}
          onBlur={handleBlur(field)}
          aria-invalid={isInvalid ? true : undefined}
          aria-describedby={isInvalid ? errorId : undefined}
        />
        {isInvalid && (
          <span className="text-cax-danger text-xs" id={errorId}>
            <span className="mr-1">
              <FontAwesomeIcon iconType="exclamation-circle" styleType="solid" />
            </span>
            {errors[field]}
          </span>
        )}
      </div>
    );
  };

  return (
    <form className="grid gap-y-6" onSubmit={handleSubmit}>
      <h2 className="text-center text-2xl font-bold">
        {values.type === "signin" ? "サインイン" : "新規登録"}
      </h2>

      <div className="flex justify-center">
        <button
          className="text-cax-brand underline"
          onClick={handleToggleType}
          type="button"
        >
          {values.type === "signin" ? "初めての方はこちら" : "サインインはこちら"}
        </button>
      </div>

      <div className="grid gap-y-2">
        {renderField("username", "ユーザー名", {
          autoComplete: "username",
          leftItem: <span className="text-cax-text-subtle leading-none">@</span>,
        })}

        {values.type === "signup" && renderField("name", "名前", {
          autoComplete: "nickname",
        })}

        {renderField("password", "パスワード", {
          type: "password",
          autoComplete: values.type === "signup" ? "new-password" : "current-password",
        })}
      </div>

      {values.type === "signup" ? (
        <p>
          <Link className="text-cax-brand underline" onClick={onRequestCloseModal} to="/terms">
            利用規約
          </Link>
          に同意して
        </p>
      ) : null}

      <ModalSubmitButton disabled={submitting || invalid} loading={submitting}>
        {values.type === "signin" ? "サインイン" : "登録する"}
      </ModalSubmitButton>

      <ModalErrorMessage>{submitError ?? null}</ModalErrorMessage>
    </form>
  );
};
