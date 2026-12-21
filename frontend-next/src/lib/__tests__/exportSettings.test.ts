import {
  algorithmGroupLabel,
  defaultExportSettings,
  resolveExportBackgroundColor,
} from "../exportSettings";

describe("defaultExportSettings", () => {
  it("defaults to PSD and mirrors studio transparency", () => {
    expect(defaultExportSettings(null)).toMatchObject({
      format: "psd",
      preserveTransparentBackground: true,
      includeBackgroundAsSeparateLayer: false,
      includeLayerNames: true,
      exportHiddenLayers: false,
    });
    expect(defaultExportSettings("#333333")).toMatchObject({
      preserveTransparentBackground: false,
      includeBackgroundAsSeparateLayer: true,
    });
  });
});

describe("resolveExportBackgroundColor", () => {
  it("returns null when preserving transparency", () => {
    expect(
      resolveExportBackgroundColor("#000000", {
        preserveTransparentBackground: true,
      }),
    ).toBeNull();
  });

  it("returns the studio fill when not preserving transparency", () => {
    expect(
      resolveExportBackgroundColor("#ffffff", {
        preserveTransparentBackground: false,
      }),
    ).toBe("#ffffff");
  });
});

describe("algorithmGroupLabel", () => {
  it("returns the human label for known algorithms", () => {
    expect(algorithmGroupLabel("flow_field")).toBe("Flow Field");
  });
});
