"use client";

import { useState } from "react";

/** Password box with a Show / Hide button. Pass the same className the plain input would use. */
export default function PasswordInput({ className = "", ...p }: Omit<React.InputHTMLAttributes<HTMLInputElement>, "type">) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input {...p} type={show ? "text" : "password"} className={`${className} pr-16`} />
      <button
        type="button"
        onClick={() => setShow((v) => !v)}
        aria-label={show ? "Hide password" : "Show password"}
        className="absolute inset-y-0 right-0 px-3 text-xs font-bold text-forest hover:text-pink"
      >
        {show ? "Hide" : "Show"}
      </button>
    </div>
  );
}

