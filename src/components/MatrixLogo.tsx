import React, { useContext } from "react";
import ThemeContext from "../context/ThemeContext";
import { cn } from "../utils/cn";
import matrixLogoDark from "../assets/matrix-logo-dark.svg";
import matrixLogoWhite from "../assets/matrix-logo-white.svg";

export interface MatrixLogoProps {
  className?: string;
  alt?: string;
}

/**
 * Renders the high-contrast Matrix brand logo for the active theme
 * (white badge in dark mode, dark badge in light mode).
 */
export const MatrixLogo: React.FC<MatrixLogoProps> = ({
  className,
  alt = "Matrix",
}) => {
  const themeContext = useContext(ThemeContext);
  const isDark =
    themeContext?.isDark ??
    (typeof document !== "undefined" &&
      document.documentElement.classList.contains("dark"));

  return (
    <img
      src={isDark ? matrixLogoWhite : matrixLogoDark}
      alt={alt}
      data-matrix-logo={isDark ? "white" : "dark"}
      className={cn("h-8 w-8 shrink-0 object-contain", className)}
    />
  );
};

export default MatrixLogo;
