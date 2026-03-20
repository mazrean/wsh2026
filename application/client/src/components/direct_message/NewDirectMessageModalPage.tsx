import { ChangeEvent, FormEvent, useCallback, useMemo, useState } from "react";

import { Button } from "@web-speed-hackathon-2026/client/src/components/foundation/Button";
import { Input } from "@web-speed-hackathon-2026/client/src/components/foundation/Input";
import { FontAwesomeIcon } from "@web-speed-hackathon-2026/client/src/components/foundation/FontAwesomeIcon";
import { ModalErrorMessage } from "@web-speed-hackathon-2026/client/src/components/modal/ModalErrorMessage";
import { ModalSubmitButton } from "@web-speed-hackathon-2026/client/src/components/modal/ModalSubmitButton";
import { NewDirectMessageFormData } from "@web-speed-hackathon-2026/client/src/direct_message/types";
import { validate } from "@web-speed-hackathon-2026/client/src/direct_message/validation";

interface Props {
  id: string;
  onSubmit: (values: NewDirectMessageFormData) => Promise<void>;
}

export const NewDirectMessageModalPage = ({ id, onSubmit }: Props) => {
  const [values, setValues] = useState<NewDirectMessageFormData>({ username: "" });
  const [touched, setTouched] = useState<Partial<Record<keyof NewDirectMessageFormData, boolean>>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | undefined>();

  const errors = useMemo(() => validate(values), [values]);
  const invalid = Object.keys(errors).length > 0;

  const handleChange = useCallback((ev: ChangeEvent<HTMLInputElement>) => {
    setValues((prev) => ({ ...prev, username: ev.target.value }));
    setSubmitError(undefined);
  }, []);

  const handleBlur = useCallback(() => {
    setTouched((prev) => ({ ...prev, username: true }));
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

  const isInvalid = touched.username && errors.username;

  return (
    <div className="grid gap-y-6">
      <h2 className="text-center text-2xl font-bold">新しくDMを始める</h2>

      <form className="flex flex-col gap-y-6" onSubmit={handleSubmit}>
        <div className="flex flex-col gap-y-1">
          <label className="block text-sm" htmlFor="dm-username">ユーザー名</label>
          <Input
            id="dm-username"
            placeholder="username"
            leftItem={<span className="text-cax-text-subtle leading-none">@</span>}
            value={values.username}
            onChange={handleChange}
            onBlur={handleBlur}
            aria-invalid={isInvalid ? true : undefined}
            aria-describedby={isInvalid ? "dm-username-error" : undefined}
          />
          {isInvalid && (
            <span className="text-cax-danger text-xs" id="dm-username-error">
              <span className="mr-1">
                <FontAwesomeIcon iconType="exclamation-circle" styleType="solid" />
              </span>
              {errors.username}
            </span>
          )}
        </div>

        <div className="grid gap-y-2">
          <ModalSubmitButton disabled={submitting || invalid} loading={submitting}>
            DMを開始
          </ModalSubmitButton>
          <Button variant="secondary" command="close" commandfor={id}>
            キャンセル
          </Button>
        </div>

        <ModalErrorMessage>{submitError ?? null}</ModalErrorMessage>
      </form>
    </div>
  );
};
