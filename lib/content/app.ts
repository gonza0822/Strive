import { brandAssets } from "@/lib/content/home";

export const appContent = {
  appName: "Strive",
  tagline: "Convertí un objetivo en un plan y mirá si vas a llegar a tiempo.",
  downloadApp: "Descargar app",
  logoSrc: brandAssets.logoSrc,
  logoAlt: brandAssets.logoAlt,
  auth: {
    loginTitle: "Iniciar sesión",
    registerTitle: "Crear cuenta",
    email: "Correo electrónico",
    password: "Contraseña",
    name: "Nombre",
    loginButton: "Ingresar",
    registerButton: "Registrarse",
    googleButton: "Continuar con Google",
    noAccount: "¿No tenés cuenta?",
    hasAccount: "¿Ya tenés cuenta?",
    registerLink: "Registrate",
    loginLink: "Iniciá sesión",
    logout: "Cerrar sesión",
    errors: {
      invalidCredentials: "Email o contraseña incorrectos.",
      emailInUse: "Este correo ya está registrado.",
      googleConflict:
        "Este correo ya tiene cuenta con contraseña. Iniciá sesión con email.",
      dbUnavailable: "No se pudo guardar la cuenta. Probá de nuevo en un momento.",
      generic: "Ocurrió un error. Intentá de nuevo.",
    },
  },
  home: {
    welcome: "Ya estás dentro",
    signedInAs: "Sesión iniciada como",
    nextHint: "Desde acá vas a armar y seguir tus planes.",
  },
} as const;
