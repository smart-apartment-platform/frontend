import { m } from 'motion/react';

type SwitchProps = {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  id?: string;
  'aria-label'?: string;
  'aria-labelledby'?: string;
};

/** Công tắc bật/tắt (role="switch"), núm trượt kiểu animate-ui Switch. Dùng thay checkbox khi ý nghĩa là bật/tắt. */
export function Switch({ checked, onChange, disabled, id, ...aria }: SwitchProps) {
  return (
    <button type="button" role="switch" id={id} aria-checked={checked} disabled={disabled} className="switch"
      onClick={() => onChange(!checked)} {...aria}>
      <m.span className="switch-thumb" initial={false} animate={{ x: checked ? 16 : 0 }}
        whileTap={disabled ? undefined : { scaleX: 1.15 }}
        transition={{ type: 'spring', stiffness: 500, damping: 32 }} />
    </button>
  );
}
