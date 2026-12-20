import type { WindowCheckResult } from "./types";

export class ApplicationWindowChecker {
  check(scheme: {
    isActive: boolean;
    applicationWindowStatus: "open" | "closed" | "upcoming";
    isPerpetualWindow: boolean;
  }): WindowCheckResult {
    if (!scheme.isActive) {
      return {
        isActive: false,
        status: "closed",
        messageEn: "This scheme is currently inactive or archived.",
      };
    }
    if (scheme.isPerpetualWindow || scheme.applicationWindowStatus === "open") {
      return {
        isActive: true,
        status: "open",
        messageEn: "Application window is open.",
      };
    }
    if (scheme.applicationWindowStatus === "upcoming") {
      return {
        isActive: false,
        status: "upcoming",
        messageEn: "Application window has not opened yet.",
      };
    }
    return {
      isActive: false,
      status: "closed",
      messageEn: "Application window is currently closed.",
    };
  }
}
