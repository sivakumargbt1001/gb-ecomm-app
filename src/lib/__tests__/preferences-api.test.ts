import { apiFetch } from "../api-client";
import { fetchPreferences, savePreferences } from "../preferences-api";

jest.mock("../api-client");

const mockApiFetch = apiFetch as jest.MockedFunction<typeof apiFetch>;

describe("preferences-api", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("fetchPreferences reads the shopper's saved interests", async () => {
    mockApiFetch.mockResolvedValue({ interestCategoryIds: ["c1"], onboarded: true });

    expect(await fetchPreferences()).toEqual({ interestCategoryIds: ["c1"], onboarded: true });
    expect(mockApiFetch).toHaveBeenCalledWith("/api/preferences");
  });

  it("savePreferences replaces the list, and an empty list is a skip", async () => {
    mockApiFetch.mockResolvedValue({ interestCategoryIds: [], onboarded: true });

    await savePreferences([]);

    expect(mockApiFetch).toHaveBeenCalledWith("/api/preferences", {
      method: "PUT",
      body: { interestCategoryIds: [] },
    });
  });
});
