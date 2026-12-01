interface IconProps {
  name:
    | "house"
    | "flag"
    | "route"
    | "help"
    | "logout"
    | "chevronRight"
    | "chevronDown"
    | "lock"
    | "plus"
    | "search"
    | "sliders"
    | "arrowRight"
    | "arrowLeft"
    | "arrowUpRight"
    | "pencil"
    | "archive"
    | "trash"
    | "calendar"
    | "folder"
    | "signal"
    | "sparkles"
    | "check"
    | "dot"
    | "mail"
    | "box"
    | "note"
    | "clock"
    | "download"
    | "x";
  className?: string;
}

/** Small line icon used in the shell and the screens from the design. */
export function Icon({ name, className = "h-5 w-5" }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      {name === "house" ? (
        <>
          <path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1z" />
        </>
      ) : null}
      {name === "flag" ? (
        <>
          <path d="M5 21V4" />
          <path d="M5 4h11l-1.5 3.5L16 11H5" />
        </>
      ) : null}
      {name === "route" ? (
        <>
          <circle cx="6" cy="18" r="2" />
          <circle cx="18" cy="6" r="2" />
          <path d="M8 18h3a4 4 0 0 0 4-4V8" />
        </>
      ) : null}
      {name === "help" ? (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="M9.5 9.5a2.5 2.5 0 1 1 3.2 2.4c-.7.3-1.2.9-1.2 1.6V14" />
          <path d="M12 17h.01" />
        </>
      ) : null}
      {name === "logout" ? (
        <>
          <path d="M10 7V5a1 1 0 0 1 1-1h8v16h-8a1 1 0 0 1-1-1v-2" />
          <path d="M4 12h11" />
          <path d="m12 8 4 4-4 4" />
        </>
      ) : null}
      {name === "chevronRight" ? <path d="m9 6 6 6-6 6" /> : null}
      {name === "chevronDown" ? <path d="m6 9 6 6 6-6" /> : null}
      {name === "lock" ? (
        <>
          <rect x="5" y="11" width="14" height="9" rx="2" />
          <path d="M8 11V8a4 4 0 0 1 8 0v3" />
        </>
      ) : null}
      {name === "plus" ? <path d="M12 5v14M5 12h14" /> : null}
      {name === "download" ? (
        <>
          <path d="M12 4v10" />
          <path d="m8 10 4 4 4-4" />
          <path d="M5 19h14" />
        </>
      ) : null}
      {name === "x" ? <path d="M6 6l12 12M18 6 6 18" /> : null}
      {name === "search" ? (
        <>
          <circle cx="11" cy="11" r="6" />
          <path d="m20 20-3.5-3.5" />
        </>
      ) : null}
      {name === "sliders" ? (
        <>
          <path d="M4 7h16M4 17h16" />
          <circle cx="8" cy="7" r="2" fill="currentColor" />
          <circle cx="16" cy="17" r="2" fill="currentColor" />
        </>
      ) : null}
      {name === "arrowRight" ? (
        <>
          <path d="M5 12h14" />
          <path d="m13 6 6 6-6 6" />
        </>
      ) : null}
      {name === "arrowLeft" ? (
        <>
          <path d="M19 12H5" />
          <path d="m11 6-6 6 6 6" />
        </>
      ) : null}
      {name === "arrowUpRight" ? (
        <>
          <path d="M7 17 17 7" />
          <path d="M9 7h8v8" />
        </>
      ) : null}
      {name === "pencil" ? (
        <>
          <path d="M12 20h9" />
          <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4z" />
        </>
      ) : null}
      {name === "archive" ? (
        <>
          <rect x="3" y="4" width="18" height="4" rx="1" />
          <path d="M5 8v11a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8" />
          <path d="M10 12h4" />
        </>
      ) : null}
      {name === "trash" ? (
        <>
          <path d="M4 7h16" />
          <path d="M9 7V5h6v2" />
          <path d="M7 7l1 13h8l1-13" />
        </>
      ) : null}
      {name === "calendar" ? (
        <>
          <rect x="4" y="5" width="16" height="15" rx="2" />
          <path d="M8 3v4M16 3v4M4 10h16" />
        </>
      ) : null}
      {name === "folder" ? <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /> : null}
      {name === "signal" ? (
        <>
          <path d="M4 19v-3" />
          <path d="M9 19v-7" />
          <path d="M14 19V8" />
          <path d="M19 19V4" />
        </>
      ) : null}
      {name === "sparkles" ? (
        <>
          <path d="M12 3v4M12 17v4M3 12h4M17 12h4" />
          <path d="m6 6 2 2M16 16l2 2M18 6l-2 2M8 16l-2 2" />
        </>
      ) : null}
      {name === "check" ? <path d="m5 12 5 5L20 7" /> : null}
      {name === "dot" ? <circle cx="12" cy="12" r="3" /> : null}
      {name === "box" ? (
        <>
          <path d="M21 8 12 3 3 8l9 5 9-5Z" />
          <path d="M3 8v8l9 5 9-5V8" />
          <path d="M12 13v8" />
        </>
      ) : null}
      {name === "note" ? (
        <>
          <path d="M8 3h6l5 5v13a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z" />
          <path d="M14 3v5h5" />
          <path d="M9 13h6M9 17h4" />
        </>
      ) : null}
      {name === "clock" ? (
        <>
          <circle cx="12" cy="12" r="8" />
          <path d="M12 8v4l3 2" />
        </>
      ) : null}
      {name === "mail" ? (
        <>
          <rect x="3" y="5" width="18" height="14" rx="2" />
          <path d="m4 7 8 6 8-6" />
        </>
      ) : null}
    </svg>
  );
}
