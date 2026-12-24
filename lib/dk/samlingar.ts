// Den danska butikens egna Wix-samlingar. Alla är bara för admin.
export const K_DK = {
  varor: "FyndplatsDkVaror",
  priser: "FyndplatsDkPriser",
  kategorier: "FyndplatsDkKategorier",
  installningar: "FyndplatsDkInstallningar",
  blog: "FyndplatsDkBlog",
  /** En rad per påbörjat köp, och köpets hela liv. */
  ordrer: "FyndplatsDkOrdrar",
  /** Saker som bara får göras en gång: raden finns = gjort. */
  krav: "FyndplatsDkKrav",
  /** Kundernas ångeranmälningar. */
  fortrydelser: "FyndplatsDkAnger",
} as const;
