import { describe, expect, it } from "vitest";
import { guessCategory } from "@/lib/category-guess";
import { buildReminderText, whatsappShareUrl } from "@/lib/reminder";

describe("guessCategory", () => {
  it.each([
    ["Dinner at Thalassa", "FOOD"],
    ["Fish thali lunch", "FOOD"],
    ["chai and maggi", "FOOD"],
    ["Beach villa, 3 nights", "HOTEL"],
    ["Airbnb Manali", "HOTEL"],
    ["Petrol", "FUEL"],
    ["Diesel fill-up", "FUEL"],
    ["Uber to airport", "TRANSPORT"],
    ["Scooter rental", "TRANSPORT"],
    ["Toll + parking", "TRANSPORT"],
    ["Flights to Goa", "FLIGHTS"],
    ["IndiGo tickets", "FLIGHTS"],
    ["Scuba diving at Grande Island", "ACTIVITIES"],
    ["Water park tickets", "ACTIVITIES"],
    ["Cashews", "SHOPPING"],
    ["Souvenirs for family", "SHOPPING"],
  ])("%s -> %s", (title, category) => {
    expect(guessCategory(title)).toBe(category);
  });

  it("matches whole words only", () => {
    expect(guessCategory("Barbecue")).toBeNull();
    expect(guessCategory("Parking")).toBe("TRANSPORT");
    expect(guessCategory("Automatic")).toBeNull();
  });

  it("returns null when nothing fits", () => {
    expect(guessCategory("")).toBeNull();
    expect(guessCategory("x")).toBeNull();
    expect(guessCategory("Misc")).toBeNull();
  });
});

describe("buildReminderText", () => {
  it("writes a friendly nudge with UPI ID and trip link", () => {
    const text = buildReminderText({
      debtorName: "Rahul Verma",
      amountMinor: 1081500,
      currency: "INR",
      tripName: "Goa Weekend",
      upiId: "Meera@OKAXIS",
      tripUrl: "https://hisab.example/trips/t1",
    });
    expect(text).toBe(
      [
        "Hi Rahul, a quick reminder from Goa Weekend: you owe me ₹10,815.",
        "You can pay me on UPI: meera@okaxis",
        "Details: https://hisab.example/trips/t1",
        "(sent from Put Hisab)",
      ].join("\n"),
    );
  });

  it("leaves out an invalid or non-INR UPI ID and a missing link", () => {
    const text = buildReminderText({
      debtorName: "Priya",
      amountMinor: 9000,
      currency: "USD",
      tripName: "Bali",
      upiId: "meera@okaxis",
    });
    expect(text).not.toContain("UPI");
    expect(text).not.toContain("Details");
    expect(text).toContain("you owe me");
  });

  it("encodes the message for WhatsApp", () => {
    expect(whatsappShareUrl("Hi & bye\nnow")).toBe(
      "https://wa.me/?text=Hi%20%26%20bye%0Anow",
    );
  });
});
