import type {
  AnswerType,
  AnswerValue,
  DiscoveryQuestion,
} from "../types/discovery";

interface QuestionFieldProps {
  question: DiscoveryQuestion;
  value: AnswerValue | undefined;
  onChange: (value: AnswerValue) => void;
  disabled?: boolean;
}

const textLimits: Record<"short_text" | "long_text", number> = {
  short_text: 300,
  long_text: 5_000,
};

function SelectionOption({
  name,
  value,
  label,
  checked,
  onChange,
  multiple = false,
}: {
  name: string;
  value: string;
  label: string;
  checked: boolean;
  onChange: () => void;
  multiple?: boolean;
}) {
  const inputType = multiple ? "checkbox" : "radio";

  return (
    <label
      className={[
        "choice-card",
        multiple ? "choice-card--multiple" : "",
        checked ? "choice-card--selected" : "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <input
        type={inputType}
        name={name}
        value={value}
        checked={checked}
        onChange={onChange}
      />
      <span className="choice-indicator" aria-hidden="true" />
      <span className="choice-label">{label}</span>
      <span className="choice-check" aria-hidden="true">
        {checked ? "✓" : ""}
      </span>
    </label>
  );
}

function QuestionControl({
  answerType,
  question,
  value,
  onChange,
  disabled,
}: QuestionFieldProps & { answerType: AnswerType }) {
  const descriptionId = question.description
    ? `${question.id}-description`
    : undefined;

  if (answerType === "single_select") {
    return (
      <fieldset
        className="choice-list"
        disabled={disabled}
        aria-describedby={descriptionId}
      >
        <legend className="visually-hidden">{question.label}</legend>
        {question.options.map((option) => (
          <SelectionOption
            key={option.value}
            name={question.id}
            value={option.value}
            label={option.label}
            checked={value === option.value}
            onChange={() => onChange(option.value)}
          />
        ))}
      </fieldset>
    );
  }

  if (answerType === "multi_select") {
    const selectedValues = Array.isArray(value) ? value : [];

    return (
      <fieldset
        className="choice-list"
        disabled={disabled}
        aria-describedby={descriptionId}
      >
        <legend className="visually-hidden">{question.label}</legend>
        {question.options.map((option) => {
          const checked = selectedValues.includes(option.value);

          return (
            <SelectionOption
              key={option.value}
              name={question.id}
              value={option.value}
              label={option.label}
              checked={checked}
              multiple
              onChange={() =>
                onChange(
                  checked
                    ? selectedValues.filter((item) => item !== option.value)
                    : [...selectedValues, option.value],
                )
              }
            />
          );
        })}
      </fieldset>
    );
  }

  if (answerType === "boolean") {
    return (
      <fieldset
        className="choice-list choice-list--compact"
        disabled={disabled}
        aria-describedby={descriptionId}
      >
        <legend className="visually-hidden">{question.label}</legend>
        <SelectionOption
          name={question.id}
          value="yes"
          label="Yes"
          checked={value === true}
          onChange={() => onChange(true)}
        />
        <SelectionOption
          name={question.id}
          value="no"
          label="No"
          checked={value === false}
          onChange={() => onChange(false)}
        />
      </fieldset>
    );
  }

  const textValue = typeof value === "string" ? value : "";
  const maximum = textLimits[answerType];
  const describedBy = [descriptionId, `${question.id}-counter`]
    .filter(Boolean)
    .join(" ");

  if (answerType === "short_text") {
    return (
      <div className="text-control">
        <input
          id={question.id}
          type="text"
          value={textValue}
          maxLength={maximum}
          disabled={disabled}
          placeholder="Write your answer..."
          onChange={(event) => onChange(event.target.value)}
          aria-label={question.label}
          aria-describedby={describedBy}
        />
        <span id={`${question.id}-counter`} className="character-count">
          {textValue.length}/{maximum}
        </span>
      </div>
    );
  }

  return (
    <div className="text-control">
      <textarea
        id={question.id}
        value={textValue}
        maxLength={maximum}
        disabled={disabled}
        rows={6}
        placeholder="Share as much context as you can..."
        onChange={(event) => onChange(event.target.value)}
        aria-label={question.label}
        aria-describedby={describedBy}
      />
      <span id={`${question.id}-counter`} className="character-count">
        {textValue.length}/{maximum}
      </span>
    </div>
  );
}

export function QuestionField(props: QuestionFieldProps) {
  const { question } = props;

  return (
    <div className="question-field">
      <div className="question-heading">
        <div>
          <div className="question-meta">
            <span>{question.required ? "REQUIRED" : "OPTIONAL"}</span>
            <span className="meta-divider" />
            <span>
              {question.answer_type.replaceAll("_", " ").toUpperCase()}
            </span>
          </div>
          <h2>{question.label}</h2>
          {question.description && (
            <p id={`${question.id}-description`}>{question.description}</p>
          )}
        </div>
      </div>
      <QuestionControl {...props} answerType={question.answer_type} />
    </div>
  );
}
