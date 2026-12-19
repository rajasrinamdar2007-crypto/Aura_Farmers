import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";

import {
  buildApprovedAutofillValues,
  makeAutofillScript,
} from "../lib/portal-autofill";

class MockInput {
  type = "text";
  tagName = "INPUT";
  disabled = false;
  readOnly = false;
  placeholder = "";
  labels: string[] = [];
  value: string;
  parentElement: { innerText: string; textContent: string };

  constructor(
    readonly name: string,
    readonly id: string,
    initialValue: string,
    parentText: string,
  ) {
    this.value = initialValue;
    this.parentElement = { innerText: parentText, textContent: parentText };
  }

  getAttribute(name: string) {
    if (name === "placeholder") return this.placeholder;
    return "";
  }

  dispatchEvent() {}
}

function runScript(inputs: unknown[], mappedValues: Record<string, string>) {
  const messages: string[] = [];
  const document = {
    getElementById: () => null,
    querySelectorAll: (selector: string) =>
      selector === "iframe" ? [] : inputs,
  };
  const window = {
    ReactNativeWebView: {
      postMessage: (message: string) => messages.push(message),
    },
  };

  runInNewContext(makeAutofillScript(mappedValues), {
    document,
    window,
    location: { hostname: "example.gov.in" },
    Event: class {},
  });
  return messages;
}

describe("official portal autofill", () => {
  it("only exposes explicitly approved canonical values", () => {
    const values = buildApprovedAutofillValues(
      [
        {
          fieldKey: "personal.full_name",
          universalProfileField: "personal.full_name",
          valueToFill: "Demo Farmer",
        },
        {
          fieldKey: "personal.mobile",
          universalProfileField: "personal.mobile",
          valueToFill: "9990000000",
        },
        {
          fieldKey: "financial.account_number",
          universalProfileField: "financial.account_number",
          valueToFill: "UNAPPROVED-ACCOUNT",
        },
      ],
      ["personal.full_name", "personal.mobile"],
    );

    expect(values).toEqual({
      "personal.full_name": "Demo Farmer",
      "personal.mobile": "9990000000",
    });
  });

  it("skips Aadhaar and organization-name fields while filling approved personal fields", () => {
    const values = buildApprovedAutofillValues(
      [
        {
          fieldKey: "personal.full_name",
          universalProfileField: "personal.full_name",
          valueToFill: "Demo Farmer",
        },
        {
          fieldKey: "personal.mobile",
          universalProfileField: "personal.mobile",
          valueToFill: "9990000000",
        },
      ],
      ["personal.full_name", "personal.mobile"],
    );
    const blankAadhaar = new MockInput("txtsrch", "", "", "Farmer Name");
    const enteredAadhaar = new MockInput(
      "aadhar",
      "aadhar-input",
      "USER-ENTERED-VALUE",
      "Aadhar",
    );
    const applicantName = new MockInput(
      "applicantName",
      "applicant-name",
      "",
      "Applicant Full Name",
    );
    const organizationName = new MockInput(
      "organizationName",
      "organization-name",
      "",
      "Organization Name",
    );
    const mobile = new MockInput("mobile", "mobile-input", "", "Mobile Number");

    const messages = runScript(
      [blankAadhaar, enteredAadhaar, applicantName, organizationName, mobile],
      values,
    );

    expect(blankAadhaar.value).toBe("");
    expect(enteredAadhaar.value).toBe("USER-ENTERED-VALUE");
    expect(applicantName.value).toBe("Demo Farmer");
    expect(organizationName.value).toBe("");
    expect(mobile.value).toBe("9990000000");
    expect(JSON.parse(messages[0]).count).toBe(2);
  });

  it("fills a blank select whose placeholder uses a non-empty sentinel value", () => {
    const state = {
      name: "state",
      id: "state",
      tagName: "SELECT",
      type: "select-one",
      disabled: false,
      readOnly: false,
      value: "0",
      selectedIndex: 0,
      options: [
        { value: "0", text: "State *", disabled: true },
        { value: "MH", text: "Maharashtra", disabled: false },
      ],
      labels: [],
      parentElement: { innerText: "State *", textContent: "State *" },
      getAttribute: () => "",
      dispatchEvent() {},
    };

    const messages = runScript([state], { "address.state": "Maharashtra" });

    expect(state.value).toBe("MH");
    expect(JSON.parse(messages[0]).count).toBe(1);
  });

  it("uses approved land area, ownership, and farmer-category values", () => {
    const landArea = new MockInput("", "land-area", "", "Land Area (Acres)");
    const ownership = new MockInput(
      "",
      "ownership",
      "",
      "Land Ownership Status",
    );
    const farmerCategory = new MockInput(
      "",
      "farmer-category",
      "",
      "Farmer Category",
    );

    runScript(
      [landArea, ownership, farmerCategory],
      {
        "land.total_area_ha": "1.5",
        "land.ownership_status": "owner",
        "personal.farmer_category": "small",
      },
    );

    expect(landArea.value).toBe("3.71");
    expect(ownership.value).toBe("owner");
    expect(farmerCategory.value).toBe("small");
  });
});
