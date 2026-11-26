import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  ScrollView,
  TouchableOpacity,
  View,
} from "react-native";

import AppText from "../components/AppText";
import { Button, Card, Field, PickerField } from "../components/ui";
import CustomImagePicker from "../components/ImagePicker";
import { MaterialDetails } from "../components/MaterialDetails";
import { CommentBox } from "../components/CommentBox";

import { Dropdown } from "react-native-element-dropdown";

import {
  ImagedSerialTag,
  MeterLineDetails,
  AssignedTenantOnSiteDetails,
  RmsScope,
  Role,
  Site,
  SiteUnitsPayload,
  SimSwapPair,
  SimSwapTenant,
} from "../types";
import { useAuth } from "../contexts/AuthContext";
import {
  buildFieldEntrySchema,
  getFirstZodError,
  getZodFieldErrors,
} from "../utils/fieldEntryValidation";

import { runOcr, scanSimSerialFromOcr } from "../utils/ocrUtils";
import { colors, radius, spacing } from "../theme";
import { styles } from "../utils/Styles";

const STANDARD_TENANT_OPTIONS = [
  "STC",
  "Mobily",
  "Zain",
  "ITC",
  "Aramco Digital",
];

const emptyMeterLineDetails = (src?: MeterLineDetails): MeterLineDetails => ({
  redLineVoltage: src?.redLineVoltage ?? "",
  redLineVoltageImage: src?.redLineVoltageImage ?? "",
  yellowLineVoltage: src?.yellowLineVoltage ?? "",
  yellowLineVoltageImage: src?.yellowLineVoltageImage ?? "",
  blueLineVoltage: src?.blueLineVoltage ?? "",
  blueLineVoltageImage: src?.blueLineVoltageImage ?? "",
  redLineCurrent: src?.redLineCurrent ?? "",
  redLineCurrentImage: src?.redLineCurrentImage ?? "",
  yellowLineCurrent: src?.yellowLineCurrent ?? "",
  yellowLineCurrentImage: src?.yellowLineCurrentImage ?? "",
  blueLineCurrent: src?.blueLineCurrent ?? "",
  blueLineCurrentImage: src?.blueLineCurrentImage ?? "",
});

const TENANT_METER_SECTIONS = [
  {
    key: "smartMeterDetails" as const,
    title: "Smart Meter Details",
    shortVoltage: "SM",
    shortCurrent: "SM",
  },
  {
    key: "multiMeterDetails" as const,
    title: "Multi Meter Details",
    shortVoltage: "Multi Meter",
    shortCurrent: "Clamp Meter",
  },
  {
    key: "itocDetails" as const,
    title: "ITOC Details",
    shortVoltage: "iTOC",
    shortCurrent: "ITOC",
  },
] as const;

const METER_PHASE_LINES = [
  {
    code: "R",
    name: "Red Line",
    color: "#dc2626",
    voltageKey: "redLineVoltage" as const,
    voltageImageKey: "redLineVoltageImage" as const,
    currentKey: "redLineCurrent" as const,
    currentImageKey: "redLineCurrentImage" as const,
    voltageLabel: "Red Line Voltage",
    voltageImageLabel: "Red Line Voltage Image",
    currentLabel: "Red Line Current",
    currentImageLabel: "Red Line Current Image",
  },
  {
    code: "Y",
    name: "Yellow Line",
    color: "#d97706",
    voltageKey: "yellowLineVoltage" as const,
    voltageImageKey: "yellowLineVoltageImage" as const,
    currentKey: "yellowLineCurrent" as const,
    currentImageKey: "yellowLineCurrentImage" as const,
    voltageLabel: "Yellow Line Voltage",
    voltageImageLabel: "Yellow Line Voltage Image",
    currentLabel: "Yellow Line Current",
    currentImageLabel: "Yellow Line Current Image",
  },
  {
    code: "B",
    name: "Blue Line",
    color: "#2563eb",
    voltageKey: "blueLineVoltage" as const,
    voltageImageKey: "blueLineVoltageImage" as const,
    currentKey: "blueLineCurrent" as const,
    currentImageKey: "blueLineCurrentImage" as const,
    voltageLabel: "Blue Line Voltage",
    voltageImageLabel: "Blue Line Voltage Image",
    currentLabel: "Blue Line Current",
    currentImageLabel: "Blue Line Current Image",
  },
] as const;

const FieldEntryForm: React.FC<{
  site: Site;
  values: SiteUnitsPayload;
  onChange: (
    k: keyof SiteUnitsPayload,
    idx: number,
    patch: Partial<ImagedSerialTag>,
  ) => void;
  onUpdateSimSwapPair: (idx: number, patch: Partial<SimSwapPair>) => void;
  onUpdateSimSwapField: (
    field: "simSwapSiteType" | "simSwapLatitude" | "simSwapLongitude",
    value: any,
  ) => void;
  onUpdateSimSwapTenant?: (idx: number, patch: Partial<SimSwapTenant>) => void;
  onUpdateSimSwapMeterPhoto?: (uri: string) => void;
  onUpdateCtMainPhoto?: (uri: string) => void;
  onUpdateSmartMeterMainPhoto?: (uri: string) => void;
  onGetLocation: () => void;
  locationBusy: boolean;
  onOpenImage: (uri: string) => void;
  saving: boolean;
  onSaveDraft: (silent?: boolean) => Promise<boolean> | void;
  onSubmit: () => void;
  simOptions: { label: string; value: string }[];
  rmsOptions: { label: string; value: string }[];
  smartLockOptions: { label: string; value: string }[];
  relevantUnitGroups: any;
  setUnitValues?: React.Dispatch<React.SetStateAction<SiteUnitsPayload>>;
  /** Called after each image is selected so the photo is persisted to the API immediately */
  onUploadImage?: (payload: SiteUnitsPayload) => Promise<void>;
  fieldErrors?: Record<string, string>;
  setFieldErrors?: React.Dispatch<React.SetStateAction<Record<string, string>>>;
}> = ({
  site,
  values,
  onChange,
  onUpdateSimSwapPair,
  onUpdateSimSwapField,
  onUpdateSimSwapTenant,
  onUpdateSimSwapMeterPhoto,
  onUpdateCtMainPhoto,
  onUpdateSmartMeterMainPhoto,
  onGetLocation,
  locationBusy,
  onOpenImage,
  saving,
  onSaveDraft,
  onSubmit,
  relevantUnitGroups,
  simOptions,
  rmsOptions,
  smartLockOptions,
  setUnitValues,
  onUploadImage,
  fieldErrors: propFieldErrors,
  setFieldErrors: propSetFieldErrors,
}) => {
  const { role } = useAuth();
  const canSeeItoc = role === Role.ADMIN || role === Role.MANAGER;
  const groups = useMemo(() => relevantUnitGroups(site), [site]);
  const pairs = useMemo(() => values.simSwapPairs ?? [], [values.simSwapPairs]);
  const isSimSwap = site.rmsScope === RmsScope.SIM_SWAP;
  const ctMainPhoto = values.simSwapCtMainPhoto;

  // ── 3-Step Wizard state for SIM Swap ─────────────────────────────────────
  const [currentStep, setCurrentStep] = useState<1 | 2 | 3>(1);
  const [stepSaving, setStepSaving] = useState(false);

  // ── Image upload busy state ──────────────────────────────────────────────
  /** Keys currently being uploaded to the server, e.g. "ctMain", "meter", "simswap-new-0", "unit-rmsUnits-0-serial" */
  const [uploadingImages, setUploadingImages] = useState<Set<string>>(
    new Set(),
  );

  const [localErrors, setLocalErrors] = useState<Record<string, string>>({});
  const errors = propFieldErrors ?? localErrors;
  const setErrors = propSetFieldErrors ?? setLocalErrors;

  const clearFieldError = (key: string) => {
    setErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  // ── Validation before submit (Zod) ──────────────────────────────────────
  const validateAndSubmit = () => {
    const schema = buildFieldEntrySchema(site, groups);
    const result = schema.safeParse(values);
    if (!result.success) {
      const errs = getZodFieldErrors(result);
      setErrors(errs);
      const first = getFirstZodError(result);
      if (first) {
        Alert.alert("Validation Error", first);
      }
      const hasStep1Error = Object.keys(errs).some(
        (k) => k.startsWith("simSwapPairs") || k === "simSwapSiteType",
      );
      if (hasStep1Error) {
        setCurrentStep(1);
        return;
      }
      const hasStep2Error = groups.some((g) =>
        Object.keys(errs).some((k) => k.startsWith(g.key)),
      );
      if (hasStep2Error) {
        setCurrentStep(2);
        return;
      }
      return;
    }
    setErrors({});
    onSubmit();
  };

  const setUploading = (key: string, busy: boolean) => {
    setUploadingImages((prev) => {
      const next = new Set(prev);
      if (busy) next.add(key);
      else next.delete(key);
      return next;
    });
  };

  /**
   * Wraps an image-selection handler with an upload loader.
   * @param imageKey  Unique key for this image slot (used to track loading state)
   * @param handler   The function that updates parent state and returns the new SiteUnitsPayload
   * @param uri       The selected image URI
   */
  const withImageUpload = async (
    imageKey: string,
    handler: () => SiteUnitsPayload,
    extraAsync?: () => Promise<void>,
  ) => {
    setUploading(imageKey, true);
    try {
      const newPayload = handler();
      // Fire API upload and any extra async work concurrently
      await Promise.all([
        onUploadImage ? onUploadImage(newPayload) : Promise.resolve(),
        extraAsync ? extraAsync() : Promise.resolve(),
      ]);
    } catch (e) {
      console.warn("[ImageUpload] Error for key", imageKey, e);
    } finally {
      setUploading(imageKey, false);
    }
  };

  const isUploading = (key: string) => uploadingImages.has(key);

  // ── OCR state ────────────────────────────────────────────────────────────
  const [ocrBusy, setOcrBusy] = useState<string | null>(null);

  /** Strip all base64 image data from the payload so only text/serial/tag data is saved.
   *  Images are already saved individually via withImageUpload on selection. */
  const stripImages = (payload: SiteUnitsPayload): SiteUnitsPayload => {
    const out = { ...payload };
    // Top-level photo fields
    delete (out as any).simSwapCtMainPhoto;
    delete (out as any).simSwapMeterPhoto;
    delete (out as any).smartMeterMainPhoto;
    // SIM swap pairs – remove image fields
    if (out.simSwapPairs) {
      out.simSwapPairs = out.simSwapPairs.map((p) => ({
        ...p,
        newSerialImage: undefined,
        oldSerialImage: undefined,
      }));
    }
    // Tenants – remove image fields
    if (out.simSwapTenants) {
      out.simSwapTenants = out.simSwapTenants.map((t) => ({
        ...t,
        meterPhoto: undefined,
        ctPhasePhotos: undefined,
      }));
    }
    // Assigned Tenants On Site Details – remove image fields
    if (out.assignedTenantsOnSIteDetails) {
      out.assignedTenantsOnSIteDetails = out.assignedTenantsOnSIteDetails.map(
        (t) => ({
          ...t,
          smartMeterDetails: t.smartMeterDetails
            ? {
                ...t.smartMeterDetails,
                redLineVoltageImage: undefined,
                yellowLineVoltageImage: undefined,
                blueLineVoltageImage: undefined,
                redLineCurrentImage: undefined,
                yellowLineCurrentImage: undefined,
                blueLineCurrentImage: undefined,
              }
            : undefined,
          multiMeterDetails: t.multiMeterDetails
            ? {
                ...t.multiMeterDetails,
                redLineVoltageImage: undefined,
                yellowLineVoltageImage: undefined,
                blueLineVoltageImage: undefined,
                redLineCurrentImage: undefined,
                yellowLineCurrentImage: undefined,
                blueLineCurrentImage: undefined,
              }
            : undefined,
          itocDetails: t.itocDetails
            ? {
                ...t.itocDetails,
                redLineVoltageImage: undefined,
                yellowLineVoltageImage: undefined,
                blueLineVoltageImage: undefined,
                redLineCurrentImage: undefined,
                yellowLineCurrentImage: undefined,
                blueLineCurrentImage: undefined,
              }
            : undefined,
        }),
      );
    }
    // Unit groups (rmsUnits, simCards, fenceLockUnits, etc.) – remove image fields
    for (const key of Object.keys(out) as Array<keyof SiteUnitsPayload>) {
      const arr = out[key];
      if (
        Array.isArray(arr) &&
        arr.length > 0 &&
        typeof arr[0] === "object" &&
        "serialImage" in (arr[0] as any)
      ) {
        (out as any)[key] = (arr as any[]).map((item: any) => ({
          ...item,
          serialImage: undefined,
          tagImage: undefined,
        }));
      }
    }
    return out;
  };

  const handleSaveAndNext = async (nextStep: 1 | 2 | 3) => {
    if (currentStep === 1 && nextStep === 2) {
      const schema = buildFieldEntrySchema(site, []);
      const result = schema.safeParse(values);
      if (!result.success) {
        const errs = getZodFieldErrors(result);
        const step1Errs = Object.entries(errs).filter(
          ([k]) => k.startsWith("simSwapPairs") || k === "simSwapSiteType",
        );
        if (step1Errs.length > 0) {
          setErrors((prev) => ({ ...prev, ...Object.fromEntries(step1Errs) }));
          return;
        }
      }
    }
    setStepSaving(true);
    try {
      // Save only text data – images are already saved individually on selection
      const stripped = stripImages(values);
      // We need to call onSaveDraft with the stripped payload.
      // Since onSaveDraft uses the parent's unitValues state, we temporarily
      // save the stripped version via the API directly.
      // The parent's handleSaveDraft calls saveSiteDraft(site._id, unitValues).
      // We'll call onUploadImage (which calls saveSiteDraft) with the stripped payload.
      if (onUploadImage) {
        await onUploadImage(stripped);
      }
      setCurrentStep(nextStep);
    } catch (e) {
      console.warn("[Step Save] Error:", e);
    } finally {
      setStepSaving(false);
    }
  };

  /**
   * Called when a serial image is picked for a SIM card unit.
   * Immediately uploads the image to the API then runs OCR.
   */
  const handleSimSerialImagePicked = async (
    groupKey: keyof SiteUnitsPayload,
    idx: number,
    uri: string,
  ) => {
    const imageKey = `unit-${String(groupKey)}-${idx}-serial`;
    const busyKey = `${String(groupKey)}-${idx}`;

    setUploading(imageKey, true);
    setOcrBusy(busyKey);
    try {
      // Update parent state + compute new payload for API upload
      const existing =
        (values[groupKey] as ImagedSerialTag[] | undefined) ?? [];
      const arr = [...existing];
      arr[idx] = { ...arr[idx], serialImage: uri };
      const newPayload = { ...values, [groupKey]: arr };
      onChange(groupKey, idx, { serialImage: uri });

      // Upload to API + OCR concurrently
      const [, ocrText] = await Promise.all([
        onUploadImage ? onUploadImage(newPayload) : Promise.resolve(),
        runOcr(uri),
      ]);
      const known = simOptions.map((o) => o.value);
      const { extracted, matched } = scanSimSerialFromOcr(ocrText, known);

      if (matched) {
        onChange(groupKey, idx, { serialNumber: matched });
        Alert.alert("✓ SIM serial detected", `Auto-filled: ${matched}`);
      } else if (extracted) {
        Alert.alert(
          "SIM not found",
          `Scanned serial: ${extracted}\n\nThis number is not in the SIM list. Please select manually.`,
        );
      } else {
        Alert.alert(
          "OCR",
          "Could not find an 18-digit serial number in this image. Please enter manually.",
        );
      }
    } catch (e) {
      console.warn("[OCR] failed:", e);
      Alert.alert(
        "OCR failed",
        "Could not scan this image. Please select the serial manually.",
      );
    } finally {
      setOcrBusy(null);
      setUploading(imageKey, false);
    }
  };

  /**
   * Called when the New SIM serial image is picked inside a SIM Swap pair.
   * Immediately uploads the image to the API then runs OCR.
   */
  const handleSimSwapNewSerialImagePicked = async (
    pairIdx: number,
    uri: string,
  ) => {
    const imageKey = `simswap-new-${pairIdx}`;
    setUploading(imageKey, true);
    setOcrBusy(imageKey);
    try {
      const pairs = [...(values.simSwapPairs ?? [])];
      pairs[pairIdx] = { ...pairs[pairIdx], newSerialImage: uri };
      const newPayload = { ...values, simSwapPairs: pairs };
      onUpdateSimSwapPair(pairIdx, { newSerialImage: uri });

      const [, ocrText] = await Promise.all([
        onUploadImage ? onUploadImage(newPayload) : Promise.resolve(),
        runOcr(uri),
      ]);
      const known = simOptions.map((o) => o.value);
      const { extracted, matched } = scanSimSerialFromOcr(ocrText, known);

      if (matched) {
        onUpdateSimSwapPair(pairIdx, { newSerialNumber: matched });
        Alert.alert("✓ SIM serial detected", `Auto-filled: ${matched}`);
      } else if (extracted) {
        Alert.alert(
          "SIM not found",
          `Scanned serial: ${extracted}\n\nThis number is not in the SIM list. Please select manually.`,
        );
      } else {
        Alert.alert(
          "OCR",
          "Could not find an 18-digit serial number in this image. Please enter manually.",
        );
      }
    } catch (e) {
      console.warn("[OCR] failed:", e);
      Alert.alert(
        "OCR failed",
        "Could not scan this image. Please select the serial manually.",
      );
    } finally {
      setOcrBusy(null);
      setUploading(imageKey, false);
    }
  };

  /** Handle CT Main Photo selection with upload and loader */
  const handleCtMainPhotoPicked = (uri: string) => {
    withImageUpload("ctMain", () => {
      onUpdateCtMainPhoto?.(uri);
      return { ...values, simSwapCtMainPhoto: uri };
    });
  };

  /** Handle Meter Photo selection with upload and loader */
  const handleMeterPhotoPicked = (uri: string) => {
    withImageUpload("meter", () => {
      onUpdateSimSwapMeterPhoto?.(uri);
      return { ...values, simSwapMeterPhoto: uri };
    });
  };

  /** Handle Smart Meter Main Photo selection with upload and loader */
  const handleSmartMeterMainPhotoPicked = (uri: string) => {
    clearFieldError("smartMeterMainPhoto");
    withImageUpload("smartMeterMainPhoto", () => {
      onUpdateSmartMeterMainPhoto?.(uri);
      const next = { ...values, smartMeterMainPhoto: uri };
      if (setUnitValues) setUnitValues(next);
      return next;
    });
  };

  const handleSmartMeterMainPhotoCleared = () => {
    clearFieldError("smartMeterMainPhoto");
    if (setUnitValues) {
      setUnitValues((prev) => ({ ...prev, smartMeterMainPhoto: undefined }));
    }
    if (onUpdateSmartMeterMainPhoto) {
      onUpdateSmartMeterMainPhoto("");
    }
  };

  /** Handle Tenant CT Phase photo selection with upload and loader */
  const handleTenantPhasePhotoPicked = (
    tenantIdx: number,
    phaseIdx: number,
    uri: string,
  ) => {
    const imageKey = `tenant-${tenantIdx}-phase-${phaseIdx}`;
    withImageUpload(imageKey, () => {
      const tenants = [...(values.simSwapTenants ?? [])];
      const tenant = { ...tenants[tenantIdx] };
      const phasePhotos = [...(tenant.ctPhasePhotos ?? ["", "", ""])];
      phasePhotos[phaseIdx] = uri;
      tenant.ctPhasePhotos = phasePhotos;
      tenants[tenantIdx] = tenant;
      onUpdateSimSwapTenant?.(tenantIdx, { ctPhasePhotos: phasePhotos });
      return { ...values, simSwapTenants: tenants };
    });
  };

  // ── Assigned Tenants on Site & Meter Readings ────────────────────────────
  const assignedTenants = useMemo(() => {
    const list = (values.assignedTenantsOnSIteDetails ??
      []) as AssignedTenantOnSiteDetails[];
    const targetCount = Math.min(
      4,
      Math.max(site.numberOfTenants ?? 0, list.length, 0),
    );
    if (list.length < targetCount && targetCount > 0) {
      const filled = [...list];
      for (let i = list.length; i < targetCount; i++) {
        filled.push({
          tenantName: values.simSwapTenants?.[i]?.tenantName ?? "",
          smartMeterDetails: emptyMeterLineDetails(),
          multiMeterDetails: emptyMeterLineDetails(),
          itocDetails: emptyMeterLineDetails(),
        });
      }
      return filled;
    }
    return list;
  }, [
    values.assignedTenantsOnSIteDetails,
    site.numberOfTenants,
    values.simSwapTenants,
  ]);

  useEffect(() => {
    const list = values.assignedTenantsOnSIteDetails ?? [];
    const targetCount = Math.min(
      4,
      Math.max(site.numberOfTenants ?? 0, list.length, 0),
    );
    if (list.length < targetCount && targetCount > 0 && setUnitValues) {
      const filled = [...list];
      for (let i = list.length; i < targetCount; i++) {
        filled.push({
          tenantName: values.simSwapTenants?.[i]?.tenantName ?? "",
          smartMeterDetails: emptyMeterLineDetails(),
          multiMeterDetails: emptyMeterLineDetails(),
          itocDetails: emptyMeterLineDetails(),
        });
      }
      setUnitValues((prev) => ({
        ...prev,
        assignedTenantsOnSIteDetails: filled,
      }));
    }
  }, [site.numberOfTenants, setUnitValues]);

  const updateAssignedTenants = (newTenants: AssignedTenantOnSiteDetails[]) => {
    if (setUnitValues) {
      setUnitValues((prev) => ({
        ...prev,
        assignedTenantsOnSIteDetails: newTenants,
      }));
    }
  };

  const handleAddTenant = () => {
    if (assignedTenants.length >= 4) {
      Alert.alert(
        "Limit Reached",
        "A maximum of 4 tenants can be added per site.",
      );
      return;
    }
    const next = [
      ...assignedTenants,
      {
        tenantName: "",
        smartMeterDetails: emptyMeterLineDetails(),
        multiMeterDetails: emptyMeterLineDetails(),
        itocDetails: emptyMeterLineDetails(),
      },
    ];
    updateAssignedTenants(next);
  };

  const handleRemoveTenant = (idx: number) => {
    Alert.alert(
      "Remove Tenant",
      `Are you sure you want to remove Tenant #${idx + 1}?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Remove",
          style: "destructive",
          onPress: () => {
            const next = [...assignedTenants];
            next.splice(idx, 1);
            updateAssignedTenants(next);
          },
        },
      ],
    );
  };

  const handleUpdateTenantName = (idx: number, name: string) => {
    if (name && name !== "Other") {
      const isAlreadyTaken = assignedTenants.some(
        (t, i) =>
          i !== idx &&
          t.tenantName?.trim().toLowerCase() === name.trim().toLowerCase(),
      );
      if (isAlreadyTaken) {
        Alert.alert(
          "Duplicate Tenant",
          `"${name}" is already assigned to another tenant. Please select a different tenant name.`,
        );
        return;
      }
    }
    const next = [...assignedTenants];
    if (!next[idx]) {
      next[idx] = {
        tenantName: "",
        smartMeterDetails: emptyMeterLineDetails(),
        multiMeterDetails: emptyMeterLineDetails(),
        itocDetails: emptyMeterLineDetails(),
      };
    }
    next[idx] = { ...next[idx], tenantName: name };
    updateAssignedTenants(next);
  };

  const handleUpdateTenantPowerFactor = (
    idx: number,
    patch: {
      redLinePowerFactor?: string;
      yellowLinePowerFactor?: string;
      blueLinePowerFactor?: string;
    },
  ) => {
    const next = [...assignedTenants];
    if (!next[idx]) {
      next[idx] = {
        tenantName: "",
        smartMeterDetails: emptyMeterLineDetails(),
        multiMeterDetails: emptyMeterLineDetails(),
        itocDetails: emptyMeterLineDetails(),
      };
    }
    next[idx] = { ...next[idx], ...patch };
    updateAssignedTenants(next);
  };

  const handleUpdateTenantMeterDetails = (
    tenantIdx: number,
    sectionKey: "smartMeterDetails" | "multiMeterDetails" | "itocDetails",
    patch: Partial<MeterLineDetails>,
  ) => {
    const next = [...assignedTenants];
    const existingTenant = next[tenantIdx] ?? {
      tenantName: "",
    };
    next[tenantIdx] = {
      ...existingTenant,
      [sectionKey]: {
        ...emptyMeterLineDetails(existingTenant[sectionKey]),
        ...patch,
      },
    };
    updateAssignedTenants(next);
  };

  const handleTenantMeterPhotoPicked = (
    tenantIdx: number,
    sectionKey: "smartMeterDetails" | "multiMeterDetails" | "itocDetails",
    imageField: keyof MeterLineDetails,
    uri: string,
  ) => {
    const imageKey = `tenant-${tenantIdx}-${sectionKey}-${String(imageField)}`;
    withImageUpload(imageKey, () => {
      const next = [...assignedTenants];
      const existingTenant = next[tenantIdx] ?? { tenantName: "" };
      next[tenantIdx] = {
        ...existingTenant,
        [sectionKey]: {
          ...emptyMeterLineDetails(existingTenant[sectionKey]),
          [imageField]: uri,
        },
      };
      updateAssignedTenants(next);
      return { ...values, assignedTenantsOnSIteDetails: next };
    });
  };

  const handleClearTenantMeterPhoto = (
    tenantIdx: number,
    sectionKey: "smartMeterDetails" | "multiMeterDetails" | "itocDetails",
    imageField: keyof MeterLineDetails,
  ) => {
    handleUpdateTenantMeterDetails(tenantIdx, sectionKey, {
      [imageField]: "",
    });
  };

  const renderAssignedTenantsSection = () => {
    return (
      <View style={{ marginTop: spacing.lg }}>
        {/* Header with title and Add Tenant button */}
        <Card style={{ marginBottom: spacing.md }}>
          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: spacing.xs,
            }}
          >
            <View style={{ flex: 1, marginRight: spacing.sm }}>
              <AppText style={styles.cardTitle}>
                Assigned Tenants On Site & Meter Details
              </AppText>
              <AppText style={styles.muted}>
                {canSeeItoc
                  ? "Manage up to 4 tenants with Smart Meter, Multi Meter, ITOC Voltage & Current readings and Power Factor."
                  : "Manage up to 4 tenants with Smart Meter and Multi Meter Voltage & Current readings."}
              </AppText>
            </View>
            {assignedTenants.length < 4 && (
              <Button
                title="+ Add Tenant"
                variant="secondary"
                onPress={handleAddTenant}
              />
            )}
          </View>
        </Card>

        {assignedTenants.length === 0 && (
          <Card>
            <AppText
              style={[
                styles.muted,
                { textAlign: "center", paddingVertical: spacing.md },
              ]}
            >
              No tenants configured yet. Tap "+ Add Tenant" to configure a
              tenant on this site.
            </AppText>
          </Card>
        )}

        {assignedTenants.map((tenant, idx) => {
          const tenantLabel = tenant.tenantName
            ? `Tenant ${idx + 1} (${tenant.tenantName})`
            : `Tenant ${idx + 1}`;
          const sm = emptyMeterLineDetails(tenant.smartMeterDetails);
          const mm = emptyMeterLineDetails(tenant.multiMeterDetails);
          const itoc = emptyMeterLineDetails(tenant.itocDetails);

          return (
            <Card
              key={idx}
              style={{
                marginBottom: spacing.lg,
                borderColor: colors.brand,
                borderWidth: 1,
              }}
            >
              {/* Tenant Header */}
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "center",
                  borderBottomWidth: 1,
                  borderBottomColor: "#e2e8f0",
                  paddingBottom: spacing.sm,
                  marginBottom: spacing.md,
                }}
              >
                <AppText
                  style={[
                    styles.cardTitle,
                    { color: colors.brand, fontSize: 16 },
                  ]}
                >
                  {tenantLabel}
                </AppText>
                <TouchableOpacity
                  onPress={() => handleRemoveTenant(idx)}
                  style={{
                    backgroundColor: "#fee2e2",
                    paddingHorizontal: spacing.sm,
                    paddingVertical: spacing.xs / 2,
                    borderRadius: radius.sm,
                  }}
                >
                  <AppText
                    style={{
                      color: "#b91c1c",
                      fontWeight: "bold",
                      fontSize: 12,
                    }}
                  >
                    Remove
                  </AppText>
                </TouchableOpacity>
              </View>

              {/* Tenant Name Selector */}
              <PickerField
                label="Select Tenant Name *"
                value={tenant.tenantName || undefined}
                options={STANDARD_TENANT_OPTIONS}
                placeholder="Choose tenant (e.g. STC, Mobily, Zain)..."
                onChange={(chosen) => handleUpdateTenantName(idx, chosen)}
              />

              {/* If "Other" chosen or custom name */}
              {tenant.tenantName === "Other" && (
                <Field
                  label="Custom Tenant Name *"
                  placeholder="Enter custom tenant name"
                  value={tenant.tenantName === "Other" ? "" : tenant.tenantName}
                  onChangeText={(txt) => handleUpdateTenantName(idx, txt)}
                />
              )}

              {/* Reference Summary Table: Voltage (SM / Multi Meter / iTOC) & Current (SM / Clamp Meter / ITOC) & Power Factor */}
              <View style={{ marginTop: spacing.sm, marginBottom: spacing.md }}>
                <AppText
                  style={[styles.imgLabel, { marginBottom: spacing.xs }]}
                >
                  Readings Summary Table (
                  {tenant.tenantName || `Tenant ${idx + 1}`})
                </AppText>
                <ScrollView horizontal showsHorizontalScrollIndicator={true}>
                  <View
                    style={{
                      borderWidth: 1,
                      borderColor: "#cbd5e1",
                      borderRadius: radius.sm,
                      overflow: "hidden",
                      backgroundColor: "#ffffff",
                    }}
                  >
                    {/* Header Row 1 */}
                    <View
                      style={{
                        flexDirection: "row",
                        borderBottomWidth: 1,
                        borderBottomColor: "#cbd5e1",
                      }}
                    >
                      <View
                        style={{
                          width: canSeeItoc ? 270 : 180,
                          backgroundColor: "#0f172a",
                          paddingVertical: 6,
                          alignItems: "center",
                          borderRightWidth: 1,
                          borderRightColor: "#334155",
                        }}
                      >
                        <AppText
                          style={{
                            color: "#ffffff",
                            fontWeight: "bold",
                            fontSize: 12,
                          }}
                        >
                          Voltage
                        </AppText>
                      </View>
                      <View
                        style={{
                          width: canSeeItoc ? 270 : 180,
                          backgroundColor: "#065f46",
                          paddingVertical: 6,
                          alignItems: "center",
                          borderRightWidth: canSeeItoc ? 1 : 0,
                          borderRightColor: "#047857",
                        }}
                      >
                        <AppText
                          style={{
                            color: "#ffffff",
                            fontWeight: "bold",
                            fontSize: 12,
                          }}
                        >
                          Current
                        </AppText>
                      </View>
                      {canSeeItoc && (
                        <View
                          style={{
                            width: 90,
                            backgroundColor: "#134e4a",
                            paddingVertical: 6,
                            alignItems: "center",
                          }}
                        >
                          <AppText
                            style={{
                              color: "#ffffff",
                              fontWeight: "bold",
                              fontSize: 12,
                            }}
                          >
                            Power Factor
                          </AppText>
                        </View>
                      )}
                    </View>
                    {/* Header Row 2 */}
                    <View
                      style={{
                        flexDirection: "row",
                        borderBottomWidth: 1,
                        borderBottomColor: "#cbd5e1",
                      }}
                    >
                      {(canSeeItoc
                        ? ["SM", "Multi Meter", "iTOC"]
                        : ["SM", "Multi Meter"]
                      ).map((title, i) => (
                        <View
                          key={`vh-${i}`}
                          style={{
                            width: 90,
                            backgroundColor: "#e0f2fe",
                            paddingVertical: 5,
                            paddingHorizontal: 4,
                            alignItems: "center",
                            borderRightWidth: 1,
                            borderRightColor: "#cbd5e1",
                          }}
                        >
                          <AppText
                            style={{
                              fontSize: 11,
                              fontWeight: "600",
                              color: "#0369a1",
                              textAlign: "center",
                            }}
                          >
                            {title}
                          </AppText>
                        </View>
                      ))}
                      {(canSeeItoc
                        ? ["SM", "Clamp Meter", "ITOC"]
                        : ["SM", "Clamp Meter"]
                      ).map((title, i, arr) => (
                        <View
                          key={`ch-${i}`}
                          style={{
                            width: 90,
                            backgroundColor: "#d1fae5",
                            paddingVertical: 5,
                            paddingHorizontal: 4,
                            alignItems: "center",
                            borderRightWidth:
                              canSeeItoc || i < arr.length - 1 ? 1 : 0,
                            borderRightColor: "#cbd5e1",
                          }}
                        >
                          <AppText
                            style={{
                              fontSize: 11,
                              fontWeight: "600",
                              color: "#047857",
                              textAlign: "center",
                            }}
                          >
                            {title}
                          </AppText>
                        </View>
                      ))}
                      {canSeeItoc && (
                        <View
                          style={{
                            width: 90,
                            backgroundColor: "#ccfbf1",
                            paddingVertical: 5,
                            paddingHorizontal: 4,
                            alignItems: "center",
                          }}
                        >
                          <AppText
                            style={{
                              fontSize: 11,
                              fontWeight: "600",
                              color: "#0f766e",
                              textAlign: "center",
                            }}
                          >
                            iTOC
                          </AppText>
                        </View>
                      )}
                    </View>
                    {/* Data Row */}
                    <View style={{ flexDirection: "row" }}>
                      {[
                        {
                          r: sm.redLineVoltage,
                          y: sm.yellowLineVoltage,
                          b: sm.blueLineVoltage,
                        },
                        {
                          r: mm.redLineVoltage,
                          y: mm.yellowLineVoltage,
                          b: mm.blueLineVoltage,
                        },
                        ...(canSeeItoc
                          ? [
                              {
                                r: itoc.redLineVoltage,
                                y: itoc.yellowLineVoltage,
                                b: itoc.blueLineVoltage,
                              },
                            ]
                          : []),
                        {
                          r: sm.redLineCurrent,
                          y: sm.yellowLineCurrent,
                          b: sm.blueLineCurrent,
                        },
                        {
                          r: mm.redLineCurrent,
                          y: mm.yellowLineCurrent,
                          b: mm.blueLineCurrent,
                        },
                        ...(canSeeItoc
                          ? [
                              {
                                r: itoc.redLineCurrent,
                                y: itoc.yellowLineCurrent,
                                b: itoc.blueLineCurrent,
                              },
                              {
                                r:
                                  tenant.redLinePowerFactor ??
                                  itoc.redLinePowerFactor,
                                y:
                                  tenant.yellowLinePowerFactor ??
                                  itoc.yellowLinePowerFactor,
                                b:
                                  tenant.blueLinePowerFactor ??
                                  itoc.blueLinePowerFactor,
                              },
                            ]
                          : []),
                      ].map((cell, cIdx, arr) => (
                        <View
                          key={cIdx}
                          style={{
                            width: 90,
                            padding: 6,
                            borderRightWidth: cIdx < arr.length - 1 ? 1 : 0,
                            borderRightColor: "#cbd5e1",
                            backgroundColor:
                              cIdx % 2 === 0 ? "#ffffff" : "#f8fafc",
                          }}
                        >
                          <AppText style={{ fontSize: 11, marginBottom: 2 }}>
                            <AppText
                              style={{ fontWeight: "bold", color: "#dc2626" }}
                            >
                              R-{" "}
                            </AppText>
                            {cell.r || "-"}
                          </AppText>
                          <AppText style={{ fontSize: 11, marginBottom: 2 }}>
                            <AppText
                              style={{ fontWeight: "bold", color: "#d97706" }}
                            >
                              Y-{" "}
                            </AppText>
                            {cell.y || "-"}
                          </AppText>
                          <AppText style={{ fontSize: 11 }}>
                            <AppText
                              style={{ fontWeight: "bold", color: "#2563eb" }}
                            >
                              B-{" "}
                            </AppText>
                            {cell.b || "-"}
                          </AppText>
                        </View>
                      ))}
                    </View>
                  </View>
                </ScrollView>
              </View>

              {/* Meter Detail Sections: Smart Meter, Multi Meter (and ITOC if Admin/Manager) */}
              {TENANT_METER_SECTIONS.filter(
                (sec) => canSeeItoc || sec.key !== "itocDetails",
              ).map((sec) => {
                const sectionData = emptyMeterLineDetails(tenant[sec.key]);
                return (
                  <View
                    key={sec.key}
                    style={{
                      borderWidth: 1,
                      borderColor: "#e2e8f0",
                      borderRadius: radius.md,
                      padding: spacing.sm,
                      marginBottom: spacing.md,
                      backgroundColor: "#f8fafc",
                    }}
                  >
                    <AppText
                      style={[
                        styles.unitHeading,
                        {
                          fontSize: 14,
                          color: colors.brand,
                          marginBottom: spacing.xs,
                        },
                      ]}
                    >
                      {sec.title}
                    </AppText>

                    {METER_PHASE_LINES.map((line) => {
                      const vImgKey = `tenant-${idx}-${sec.key}-${String(
                        line.voltageImageKey,
                      )}`;
                      const cImgKey = `tenant-${idx}-${sec.key}-${String(
                        line.currentImageKey,
                      )}`;
                      const vImg = sectionData[line.voltageImageKey];
                      const cImg = sectionData[line.currentImageKey];

                      return (
                        <View
                          key={line.code}
                          style={{
                            borderWidth: 1,
                            borderColor: "#e2e8f0",
                            borderRadius: radius.sm,
                            padding: spacing.sm,
                            marginTop: spacing.xs,
                            backgroundColor: "#ffffff",
                          }}
                        >
                          <View
                            style={{
                              flexDirection: "row",
                              alignItems: "center",
                              marginBottom: spacing.xs,
                            }}
                          >
                            <View
                              style={{
                                width: 8,
                                height: 8,
                                borderRadius: 4,
                                backgroundColor: line.color,
                                marginRight: 6,
                              }}
                            />
                            <AppText
                              style={{
                                fontWeight: "bold",
                                color: line.color,
                                fontSize: 13,
                              }}
                            >
                              {line.name} ({line.code})
                            </AppText>
                          </View>

                          {/* Voltage Input & Photo */}
                          <Field
                            label={`${line.voltageLabel} (${sec.shortVoltage})`}
                            placeholder={`Enter ${line.name} voltage`}
                            value={sectionData[line.voltageKey] ?? ""}
                            keyboardType="numeric"
                            onChangeText={(val) =>
                              handleUpdateTenantMeterDetails(idx, sec.key, {
                                [line.voltageKey]: val,
                              })
                            }
                          />

                          <AppText style={styles.imgLabel}>
                            {line.voltageImageLabel}
                          </AppText>
                          {vImg ? (
                            <TouchableOpacity
                              onPress={() => onOpenImage(vImg)}
                              onLongPress={() =>
                                Alert.alert("Replace Voltage Photo?", "", [
                                  { text: "Cancel", style: "cancel" },
                                  {
                                    text: "Replace",
                                    onPress: () =>
                                      handleClearTenantMeterPhoto(
                                        idx,
                                        sec.key,
                                        line.voltageImageKey,
                                      ),
                                  },
                                ])
                              }
                            >
                              <View style={styles.thumbContainer}>
                                <Image
                                  source={{ uri: vImg }}
                                  style={styles.thumbLg}
                                />
                                {isUploading(vImgKey) && (
                                  <View style={styles.uploadOverlay}>
                                    <ActivityIndicator
                                      size="small"
                                      color="#fff"
                                    />
                                    <AppText
                                      style={{
                                        color: "#fff",
                                        fontSize: 10,
                                        marginTop: 4,
                                      }}
                                    >
                                      Uploading...
                                    </AppText>
                                  </View>
                                )}
                              </View>
                            </TouchableOpacity>
                          ) : (
                            <CustomImagePicker
                              imageUri={vImg}
                              onImageSelected={(uri) =>
                                handleTenantMeterPhotoPicked(
                                  idx,
                                  sec.key,
                                  line.voltageImageKey,
                                  uri,
                                )
                              }
                              label={`Tap to add ${line.name} voltage photo`}
                            />
                          )}

                          {/* Current Input & Photo */}
                          <View style={{ marginTop: spacing.sm }}>
                            <Field
                              label={`${line.currentLabel} (${sec.shortCurrent})`}
                              placeholder={`Enter ${line.name} current`}
                              value={sectionData[line.currentKey] ?? ""}
                              keyboardType="numeric"
                              onChangeText={(val) =>
                                handleUpdateTenantMeterDetails(idx, sec.key, {
                                  [line.currentKey]: val,
                                })
                              }
                            />
                            <AppText style={styles.imgLabel}>
                              {line.currentImageLabel}
                            </AppText>
                            {cImg ? (
                              <TouchableOpacity
                                onPress={() => onOpenImage(cImg)}
                                onLongPress={() =>
                                  Alert.alert("Replace Current Photo?", "", [
                                    { text: "Cancel", style: "cancel" },
                                    {
                                      text: "Replace",
                                      onPress: () =>
                                        handleClearTenantMeterPhoto(
                                          idx,
                                          sec.key,
                                          line.currentImageKey,
                                        ),
                                    },
                                  ])
                                }
                              >
                                <View style={styles.thumbContainer}>
                                  <Image
                                    source={{ uri: cImg }}
                                    style={styles.thumbLg}
                                  />
                                  {isUploading(cImgKey) && (
                                    <View style={styles.uploadOverlay}>
                                      <ActivityIndicator
                                        size="small"
                                        color="#fff"
                                      />
                                      <AppText
                                        style={{
                                          color: "#fff",
                                          fontSize: 10,
                                          marginTop: 4,
                                        }}
                                      >
                                        Uploading...
                                      </AppText>
                                    </View>
                                  )}
                                </View>
                              </TouchableOpacity>
                            ) : (
                              <CustomImagePicker
                                imageUri={cImg}
                                onImageSelected={(uri) =>
                                  handleTenantMeterPhotoPicked(
                                    idx,
                                    sec.key,
                                    line.currentImageKey,
                                    uri,
                                  )
                                }
                                label={`Tap to add ${line.name} current photo`}
                              />
                            )}
                          </View>
                        </View>
                      );
                    })}
                  </View>
                );
              })}

              {/* Power Factor (iTOC) Card - Admin / Manager only */}
              {canSeeItoc && (
                <View
                  style={{
                    borderWidth: 1,
                    borderColor: "#e2e8f0",
                    borderRadius: radius.md,
                    padding: spacing.sm,
                    backgroundColor: "#f0fdfa",
                  }}
                >
                  <AppText
                    style={[
                      styles.unitHeading,
                      {
                        fontSize: 14,
                        color: "#0f766e",
                        marginBottom: spacing.xs,
                      },
                    ]}
                  >
                    Power Factor (iTOC)
                  </AppText>
                  <AppText
                    style={[
                      styles.muted,
                      { fontSize: 12, marginBottom: spacing.sm },
                    ]}
                  >
                    Enter Power Factor values for Red, Yellow, and Blue lines for{" "}
                    {tenantLabel}.
                  </AppText>

                  <Field
                    label="Red Line Power Factor (R-)"
                    placeholder="e.g. 0.99"
                    value={tenant.redLinePowerFactor ?? ""}
                    keyboardType="numeric"
                    onChangeText={(val) =>
                      handleUpdateTenantPowerFactor(idx, {
                        redLinePowerFactor: val,
                      })
                    }
                  />
                  <Field
                    label="Yellow Line Power Factor (Y-)"
                    placeholder="e.g. 0.99"
                    value={tenant.yellowLinePowerFactor ?? ""}
                    keyboardType="numeric"
                    onChangeText={(val) =>
                      handleUpdateTenantPowerFactor(idx, {
                        yellowLinePowerFactor: val,
                      })
                    }
                  />
                  <Field
                    label="Blue Line Power Factor (B-)"
                    placeholder="e.g. 1"
                    value={tenant.blueLinePowerFactor ?? ""}
                    keyboardType="numeric"
                    onChangeText={(val) =>
                      handleUpdateTenantPowerFactor(idx, {
                        blueLinePowerFactor: val,
                      })
                    }
                  />
                </View>
              )}
            </Card>
          );
        })}
      </View>
    );
  };

  type CctvPhotoKey =
    | "cctvNvrPhoto"
    | "cctvNvrMainBoxPhoto"
    | "cctvFullSitePhoto";

  const cameraCount = Math.max(0, site.numberOfCameras ?? 0);
  const hardDiskCount = Math.max(0, site.numberOfHardDisks ?? 0);

  /** Handle CCTV Installation photo selection with upload and loader */
  const handleCctvPhotoPicked = (fieldKey: CctvPhotoKey, uri: string) => {
    clearFieldError(fieldKey);
    withImageUpload(fieldKey, () => {
      if (setUnitValues) {
        setUnitValues((prev) => ({ ...prev, [fieldKey]: uri }));
      }
      return { ...values, [fieldKey]: uri };
    });
  };

  /** Handle clearing / replacing a CCTV Installation photo */
  const handleCctvPhotoCleared = (fieldKey: CctvPhotoKey) => {
    if (setUnitValues) {
      setUnitValues((prev) => ({ ...prev, [fieldKey]: undefined }));
    }
  };

  const handleCctvCameraPhotoPicked = (idx: number, uri: string) => {
    const errorKey = `cctvCameraPhotos.${idx}`;
    clearFieldError(errorKey);
    clearFieldError("cctvCameraPhotos");
    withImageUpload(errorKey, () => {
      const arr = [...(values.cctvCameraPhotos ?? [])];
      while (arr.length <= idx) arr.push("");
      arr[idx] = uri;
      const patch = {
        cctvCameraPhotos: arr,
        cctvCameraPhoto: arr[0] ?? "",
      };
      if (setUnitValues) {
        setUnitValues((prev) => ({ ...prev, ...patch }));
      }
      return { ...values, ...patch };
    });
  };

  const handleCctvCameraPhotoCleared = (idx: number) => {
    const arr = [...(values.cctvCameraPhotos ?? [])];
    if (arr[idx]) {
      arr[idx] = "";
      const patch = {
        cctvCameraPhotos: arr,
        cctvCameraPhoto: arr[0] ?? "",
      };
      if (setUnitValues) {
        setUnitValues((prev) => ({ ...prev, ...patch }));
      }
    }
  };

  const handleCctvHardDiskPhotoPicked = (idx: number, uri: string) => {
    const errorKey = `cctvHardDiskPhotos.${idx}`;
    clearFieldError(errorKey);
    clearFieldError("cctvHardDiskPhotos");
    withImageUpload(errorKey, () => {
      const arr = [...(values.cctvHardDiskPhotos ?? [])];
      while (arr.length <= idx) arr.push("");
      arr[idx] = uri;
      const patch = {
        cctvHardDiskPhotos: arr,
        cctvHardDiskPhoto: arr[0] ?? "",
      };
      if (setUnitValues) {
        setUnitValues((prev) => ({ ...prev, ...patch }));
      }
      return { ...values, ...patch };
    });
  };

  const handleCctvHardDiskPhotoCleared = (idx: number) => {
    const arr = [...(values.cctvHardDiskPhotos ?? [])];
    if (arr[idx]) {
      arr[idx] = "";
      const patch = {
        cctvHardDiskPhotos: arr,
        cctvHardDiskPhoto: arr[0] ?? "",
      };
      if (setUnitValues) {
        setUnitValues((prev) => ({ ...prev, ...patch }));
      }
    }
  };

  const renderCctvInstallationPhotoItem = (
    fieldKey: CctvPhotoKey,
    label: string,
  ) => {
    const uri = values[fieldKey];
    const isUp = isUploading(fieldKey);
    const err = errors[fieldKey];

    return (
      <View key={fieldKey} style={{ marginTop: spacing.md }}>
        <AppText style={styles.imgLabel}>{label} *</AppText>
        {uri ? (
          <TouchableOpacity
            onPress={() => onOpenImage(uri)}
            onLongPress={() =>
              Alert.alert(`Replace ${label}?`, "", [
                { text: "Cancel", style: "cancel" },
                {
                  text: "Replace",
                  onPress: () => handleCctvPhotoCleared(fieldKey),
                },
              ])
            }
          >
            <View style={styles.thumbContainer}>
              <Image source={{ uri }} style={styles.thumbLg} />
              {isUp && (
                <View style={styles.uploadOverlay}>
                  <ActivityIndicator size="small" color="#fff" />
                  <AppText
                    style={{
                      color: "#fff",
                      fontSize: 10,
                      marginTop: 4,
                    }}
                  >
                    Saving…
                  </AppText>
                </View>
              )}
            </View>
            <AppText style={[styles.thumbCaption, { textAlign: "left" }]}>
              Long-press to replace
            </AppText>
          </TouchableOpacity>
        ) : isUp ? (
          <View style={styles.uploadingPlaceholder}>
            <ActivityIndicator size="small" color={colors.brand} />
            <AppText
              style={{
                color: colors.brand,
                fontSize: 10,
                marginTop: 6,
              }}
            >
              Uploading {label}…
            </AppText>
          </View>
        ) : (
          <CustomImagePicker
            imageUri={undefined}
            onImageSelected={(uri) => handleCctvPhotoPicked(fieldKey, uri)}
            label={`Tap to add ${label}`}
          />
        )}
        {!!err && (
          <AppText
            style={{
              color: colors.danger,
              fontSize: 12,
              marginTop: 4,
            }}
          >
            {err}
          </AppText>
        )}
      </View>
    );
  };

  const renderCctvCameraPhotoItem = (idx: number, count: number) => {
    const label =
      count > 1 ? `CCTV Camera #${idx + 1} Photo` : "CCTV Camera Photo";
    const uri =
      values.cctvCameraPhotos?.[idx] ||
      (idx === 0 ? values.cctvCameraPhoto : undefined);
    const uploadKey = `cctvCameraPhotos.${idx}`;
    const isUp = isUploading(uploadKey);
    const err =
      errors[uploadKey] || (idx === 0 ? errors.cctvCameraPhotos : undefined);

    return (
      <View key={`cctv-cam-${idx}`} style={{ marginTop: spacing.md }}>
        <AppText style={styles.imgLabel}>{label} *</AppText>
        {uri ? (
          <TouchableOpacity
            onPress={() => onOpenImage(uri)}
            onLongPress={() =>
              Alert.alert(`Replace ${label}?`, "", [
                { text: "Cancel", style: "cancel" },
                {
                  text: "Replace",
                  onPress: () => handleCctvCameraPhotoCleared(idx),
                },
              ])
            }
          >
            <View style={styles.thumbContainer}>
              <Image source={{ uri }} style={styles.thumbLg} />
              {isUp && (
                <View style={styles.uploadOverlay}>
                  <ActivityIndicator size="small" color="#fff" />
                  <AppText
                    style={{ color: "#fff", fontSize: 10, marginTop: 4 }}
                  >
                    Saving…
                  </AppText>
                </View>
              )}
            </View>
            <AppText style={[styles.thumbCaption, { textAlign: "left" }]}>
              Long-press to replace
            </AppText>
          </TouchableOpacity>
        ) : isUp ? (
          <View style={styles.uploadingPlaceholder}>
            <ActivityIndicator size="small" color={colors.brand} />
            <AppText
              style={{ color: colors.brand, fontSize: 10, marginTop: 6 }}
            >
              Uploading {label}…
            </AppText>
          </View>
        ) : (
          <CustomImagePicker
            imageUri={undefined}
            onImageSelected={(pickedUri) =>
              handleCctvCameraPhotoPicked(idx, pickedUri)
            }
            label={`Tap to add ${label}`}
          />
        )}
        {!!err && (
          <AppText style={{ color: colors.danger, fontSize: 12, marginTop: 4 }}>
            {err}
          </AppText>
        )}
      </View>
    );
  };

  const renderCctvHardDiskPhotoItem = (idx: number, count: number) => {
    const label = count > 1 ? `Hard Disk #${idx + 1} Photo` : "Hard Disk Photo";
    const uri =
      values.cctvHardDiskPhotos?.[idx] ||
      (idx === 0 ? values.cctvHardDiskPhoto : undefined);
    const uploadKey = `cctvHardDiskPhotos.${idx}`;
    const isUp = isUploading(uploadKey);
    const err =
      errors[uploadKey] || (idx === 0 ? errors.cctvHardDiskPhotos : undefined);

    return (
      <View key={`cctv-hd-${idx}`} style={{ marginTop: spacing.md }}>
        <AppText style={styles.imgLabel}>{label} *</AppText>
        {uri ? (
          <TouchableOpacity
            onPress={() => onOpenImage(uri)}
            onLongPress={() =>
              Alert.alert(`Replace ${label}?`, "", [
                { text: "Cancel", style: "cancel" },
                {
                  text: "Replace",
                  onPress: () => handleCctvHardDiskPhotoCleared(idx),
                },
              ])
            }
          >
            <View style={styles.thumbContainer}>
              <Image source={{ uri }} style={styles.thumbLg} />
              {isUp && (
                <View style={styles.uploadOverlay}>
                  <ActivityIndicator size="small" color="#fff" />
                  <AppText
                    style={{ color: "#fff", fontSize: 10, marginTop: 4 }}
                  >
                    Saving…
                  </AppText>
                </View>
              )}
            </View>
            <AppText style={[styles.thumbCaption, { textAlign: "left" }]}>
              Long-press to replace
            </AppText>
          </TouchableOpacity>
        ) : isUp ? (
          <View style={styles.uploadingPlaceholder}>
            <ActivityIndicator size="small" color={colors.brand} />
            <AppText
              style={{ color: colors.brand, fontSize: 10, marginTop: 6 }}
            >
              Uploading {label}…
            </AppText>
          </View>
        ) : (
          <CustomImagePicker
            imageUri={undefined}
            onImageSelected={(pickedUri) =>
              handleCctvHardDiskPhotoPicked(idx, pickedUri)
            }
            label={`Tap to add ${label}`}
          />
        )}
        {!!err && (
          <AppText style={{ color: colors.danger, fontSize: 12, marginTop: 4 }}>
            {err}
          </AppText>
        )}
      </View>
    );
  };

  const renderCctvInstallationImages = () => (
    <Card style={{ marginTop: spacing.md }}>
      <AppText style={styles.cardTitle}>Site Installation Images</AppText>
      <AppText style={[styles.muted, { marginBottom: spacing.xs }]}>
        Capture photos of the installed equipment and full site view.
      </AppText>
      {renderCctvInstallationPhotoItem("cctvNvrPhoto", "NVR Photo")}
      {renderCctvInstallationPhotoItem(
        "cctvNvrMainBoxPhoto",
        "NVR Main Box Photo",
      )}
      {Array.from({ length: cameraCount }, (_, idx) =>
        renderCctvCameraPhotoItem(idx, cameraCount),
      )}
      {Array.from({ length: hardDiskCount }, (_, idx) =>
        renderCctvHardDiskPhotoItem(idx, hardDiskCount),
      )}
      {renderCctvInstallationPhotoItem("cctvFullSitePhoto", "Full Site Photo")}
    </Card>
  );

  const renderStepIndicator = () => {
    if (!isSimSwap) return null;
    return (
      <View style={styles.stepHeader}>
        <View style={styles.stepBarContainer}>
          {/* Step 1 */}
          <TouchableOpacity
            onPress={() => setCurrentStep(1)}
            style={styles.stepTab}
          >
            <View
              style={[
                styles.stepCircle,
                currentStep === 1 && styles.stepCircleActive,
                currentStep > 1 && styles.stepCircleDone,
              ]}
            >
              <AppText
                style={[
                  styles.stepCircleText,
                  currentStep === 1 && styles.stepCircleTextActive,
                  currentStep > 1 && styles.stepCircleTextDone,
                ]}
              >
                {currentStep > 1 ? "✓" : "1"}
              </AppText>
            </View>
            <AppText
              style={[
                styles.stepLabelText,
                currentStep === 1 && styles.stepLabelTextActive,
              ]}
            >
              SIM & Tenant Details
            </AppText>
          </TouchableOpacity>

          <View
            style={[
              styles.stepConnector,
              currentStep > 1 && styles.stepConnectorActive,
            ]}
          />

          {/* Step 2 */}
          <TouchableOpacity
            disabled={currentStep < 2}
            onPress={() => setCurrentStep(2)}
            style={styles.stepTab}
          >
            <View
              style={[
                styles.stepCircle,
                currentStep === 2 && styles.stepCircleActive,
                currentStep > 2 && styles.stepCircleDone,
              ]}
            >
              <AppText
                style={[
                  styles.stepCircleText,
                  currentStep === 2 && styles.stepCircleTextActive,
                  currentStep > 2 && styles.stepCircleTextDone,
                ]}
              >
                {currentStep > 2 ? "✓" : "2"}
              </AppText>
            </View>
            <AppText
              style={[
                styles.stepLabelText,
                currentStep === 2 && styles.stepLabelTextActive,
              ]}
            >
              Smart Meter / CT Units
            </AppText>
          </TouchableOpacity>

          <View
            style={[
              styles.stepConnector,
              currentStep > 2 && styles.stepConnectorActive,
            ]}
          />

          {/* Step 3 */}
          <TouchableOpacity
            disabled={currentStep < 3}
            onPress={() => setCurrentStep(3)}
            style={styles.stepTab}
          >
            <View
              style={[
                styles.stepCircle,
                currentStep === 3 && styles.stepCircleActive,
              ]}
            >
              <AppText
                style={[
                  styles.stepCircleText,
                  currentStep === 3 && styles.stepCircleTextActive,
                ]}
              >
                3
              </AppText>
            </View>
            <AppText
              style={[
                styles.stepLabelText,
                currentStep === 3 && styles.stepLabelTextActive,
              ]}
            >
              Material & Comments
            </AppText>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  const renderUnitGroups = (groupsList: any[]) => {
    return groupsList.map((g) => {
      const arr = (values[g.key] as ImagedSerialTag[]) ?? [];
      const singular = g.label.endsWith("s") ? g.label.slice(0, -1) : g.label;
      return (
        <Card key={g.key}>
          <AppText style={styles.cardTitle}>
            {g.label} ({g.count})
          </AppText>
          {g.key === "smartMeterUnits" && (
            <View
              style={{
                marginBottom: spacing.md,
                paddingBottom: spacing.md,
                borderBottomWidth: 1,
                borderBottomColor: "#e2e8f0",
              }}
            >
              <AppText style={styles.imgLabel}>
                Upload smart meter main photo *
              </AppText>
              {values.smartMeterMainPhoto ? (
                <TouchableOpacity
                  onPress={() => onOpenImage(values.smartMeterMainPhoto!)}
                  onLongPress={() =>
                    Alert.alert("Replace smart meter main photo?", "", [
                      { text: "Cancel", style: "cancel" },
                      {
                        text: "Replace",
                        onPress: handleSmartMeterMainPhotoCleared,
                      },
                    ])
                  }
                >
                  <View style={styles.thumbContainer}>
                    <Image
                      source={{ uri: values.smartMeterMainPhoto }}
                      style={styles.thumbLg}
                    />
                    {isUploading("smartMeterMainPhoto") && (
                      <View style={styles.uploadOverlay}>
                        <ActivityIndicator size="small" color="#fff" />
                        <AppText
                          style={{ color: "#fff", fontSize: 10, marginTop: 4 }}
                        >
                          Saving…
                        </AppText>
                      </View>
                    )}
                  </View>
                  <AppText style={[styles.thumbCaption, { textAlign: "left" }]}>
                    Long-press to replace
                  </AppText>
                </TouchableOpacity>
              ) : isUploading("smartMeterMainPhoto") ? (
                <View style={styles.uploadingPlaceholder}>
                  <ActivityIndicator size="small" color={colors.brand} />
                  <AppText
                    style={{ color: colors.brand, fontSize: 10, marginTop: 6 }}
                  >
                    Uploading smart meter main photo…
                  </AppText>
                </View>
              ) : (
                <CustomImagePicker
                  imageUri={undefined}
                  onImageSelected={(uri) =>
                    handleSmartMeterMainPhotoPicked(uri)
                  }
                  label="Upload smart meter main photo"
                />
              )}
              {!!errors.smartMeterMainPhoto && (
                <AppText
                  style={{ color: colors.danger, fontSize: 12, marginTop: 4 }}
                >
                  {errors.smartMeterMainPhoto}
                </AppText>
              )}
            </View>
          )}
          {arr.map((u, idx) => (
            <View key={idx} style={styles.entryUnit}>
              <AppText style={styles.unitHeading}>
                {singular} #{idx + 1}
              </AppText>
              {g.needs.serial && (
                <>
                  {(() => {
                    const serialKey = `${String(g.key)}.${idx}.serialNumber`;
                    const serialError = errors[serialKey];
                    const options =
                      g.key === "rmsUnits"
                        ? rmsOptions
                        : g.key === "simCards"
                          ? simOptions
                          : g.key === "fenceLockUnits" || g.key === "oduUnits"
                            ? smartLockOptions
                            : null;

                    if (options) {
                      return (
                        <View style={{ marginBottom: spacing.md }}>
                          <AppText style={styles.dropdownLabel}>
                            Serial number *
                          </AppText>
                          <Dropdown
                            style={[
                              styles.dropdown,
                              !!serialError && {
                                borderColor: colors.danger,
                                borderWidth: 1.5,
                              },
                            ]}
                            placeholderStyle={styles.dropdownPlaceholder}
                            selectedTextStyle={styles.dropdownSelectedText}
                            itemTextStyle={styles.dropdownItemText}
                            inputSearchStyle={styles.dropdownSearchInput}
                            data={options}
                            search
                            maxHeight={300}
                            labelField="label"
                            valueField="value"
                            placeholder="Search serial..."
                            searchPlaceholder="Search serial..."
                            value={u.serialNumber ?? ""}
                            onChange={(item) => {
                              clearFieldError(serialKey);
                              onChange(g.key, idx, {
                                serialNumber: item.value,
                              });
                            }}
                          />
                          {!!serialError && (
                            <AppText
                              style={{
                                color: colors.danger,
                                fontSize: 12,
                                marginTop: 4,
                              }}
                            >
                              {serialError}
                            </AppText>
                          )}
                        </View>
                      );
                    }

                    return (
                      <Field
                        label="Serial number *"
                        value={u.serialNumber ?? ""}
                        error={serialError}
                        onChangeText={(t) => {
                          clearFieldError(serialKey);
                          onChange(g.key, idx, { serialNumber: t });
                        }}
                      />
                    );
                  })()}
                  <AppText style={styles.imgLabel}>Serial image</AppText>
                  {(() => {
                    const serialKey = `unit-${String(g.key)}-${idx}-serial`;
                    const uploading =
                      isUploading(serialKey) ||
                      ocrBusy === `${String(g.key)}-${idx}`;
                    if (u.serialImage) {
                      return (
                        <TouchableOpacity
                          onPress={() => onOpenImage(u.serialImage!)}
                          onLongPress={() =>
                            Alert.alert("Replace image?", "", [
                              { text: "Cancel", style: "cancel" },
                              {
                                text: "Replace",
                                onPress: () =>
                                  onChange(g.key, idx, {
                                    serialImage: undefined,
                                  }),
                              },
                            ])
                          }
                        >
                          <View style={styles.thumbContainer}>
                            <Image
                              source={{ uri: u.serialImage }}
                              style={styles.thumbLg}
                            />
                            {uploading && (
                              <View style={styles.uploadOverlay}>
                                <ActivityIndicator size="small" color="#fff" />
                                <AppText
                                  style={{
                                    color: "#fff",
                                    fontSize: 10,
                                    marginTop: 4,
                                  }}
                                >
                                  Saving…
                                </AppText>
                              </View>
                            )}
                          </View>
                        </TouchableOpacity>
                      );
                    }
                    if (uploading) {
                      return (
                        <View style={styles.uploadingPlaceholder}>
                          <ActivityIndicator
                            size="small"
                            color={colors.brand}
                          />
                          <AppText
                            style={{
                              color: colors.brand,
                              fontSize: 10,
                              marginTop: 6,
                            }}
                          >
                            Uploading…
                          </AppText>
                        </View>
                      );
                    }
                    return (
                      <CustomImagePicker
                        imageUri={u.serialImage}
                        onImageSelected={(uri) =>
                          g.key === "simCards"
                            ? handleSimSerialImagePicked(g.key, idx, uri)
                            : withImageUpload(serialKey, () => {
                                const existing =
                                  (values[g.key] as
                                    | ImagedSerialTag[]
                                    | undefined) ?? [];
                                const arr2 = [...existing];
                                arr2[idx] = { ...arr2[idx], serialImage: uri };
                                const next = { ...values, [g.key]: arr2 };
                                onChange(g.key, idx, { serialImage: uri });
                                return next;
                              })
                        }
                        label="Tap to add"
                      />
                    );
                  })()}
                </>
              )}
              {g.needs.tag && (
                <>
                  <Field
                    label="Tag number *"
                    value={u.tagNumber ?? ""}
                    error={errors[`${String(g.key)}.${idx}.tagNumber`]}
                    onChangeText={(t) => {
                      clearFieldError(`${String(g.key)}.${idx}.tagNumber`);
                      onChange(g.key, idx, { tagNumber: t });
                    }}
                  />
                  <AppText style={styles.imgLabel}>Tag image</AppText>
                  {(() => {
                    const tagKey = `unit-${String(g.key)}-${idx}-tag`;
                    const uploading = isUploading(tagKey);
                    if (u.tagImage) {
                      return (
                        <TouchableOpacity
                          onPress={() => onOpenImage(u.tagImage!)}
                          onLongPress={() =>
                            Alert.alert("Replace image?", "", [
                              { text: "Cancel", style: "cancel" },
                              {
                                text: "Replace",
                                onPress: () =>
                                  onChange(g.key, idx, { tagImage: undefined }),
                              },
                            ])
                          }
                        >
                          <View style={styles.thumbContainer}>
                            <Image
                              source={{ uri: u.tagImage }}
                              style={styles.thumbLg}
                            />
                            {uploading && (
                              <View style={styles.uploadOverlay}>
                                <ActivityIndicator size="small" color="#fff" />
                                <AppText
                                  style={{
                                    color: "#fff",
                                    fontSize: 10,
                                    marginTop: 4,
                                  }}
                                >
                                  Saving…
                                </AppText>
                              </View>
                            )}
                          </View>
                        </TouchableOpacity>
                      );
                    }
                    if (uploading) {
                      return (
                        <View style={styles.uploadingPlaceholder}>
                          <ActivityIndicator
                            size="small"
                            color={colors.brand}
                          />
                          <AppText
                            style={{
                              color: colors.brand,
                              fontSize: 10,
                              marginTop: 6,
                            }}
                          >
                            Uploading…
                          </AppText>
                        </View>
                      );
                    }
                    return (
                      <CustomImagePicker
                        imageUri={u.tagImage}
                        onImageSelected={(uri) =>
                          withImageUpload(tagKey, () => {
                            const existing =
                              (values[g.key] as
                                | ImagedSerialTag[]
                                | undefined) ?? [];
                            const arr2 = [...existing];
                            arr2[idx] = { ...arr2[idx], tagImage: uri };
                            const next = { ...values, [g.key]: arr2 };
                            onChange(g.key, idx, { tagImage: uri });
                            return next;
                          })
                        }
                        label="Tap to add"
                      />
                    );
                  })()}
                </>
              )}
            </View>
          ))}
          {arr.length === 0 && (
            <AppText style={styles.muted}>
              No units configured for this group.
            </AppText>
          )}
        </Card>
      );
    });
  };

  const renderOtherSitePhotos = () => {
    const list = values.otherSitePhotos ?? [];
    const isReadOnly = !!site.status?.completed?.done;

    return (
      <Card style={{ marginTop: spacing.md }}>
        <AppText style={styles.cardTitle}>Other Site Photos</AppText>
        <AppText style={[styles.muted, { marginBottom: spacing.sm }]}>
          Upload additional photos of the site installation
        </AppText>

        {list.length > 0 && (
          <View
            style={{
              flexDirection: "row",
              flexWrap: "wrap",
              gap: spacing.sm,
              marginBottom: spacing.md,
            }}
          >
            {list.map((uri, idx) => (
              <View
                key={`other-site-photo-${idx}`}
                style={{ width: 100, marginBottom: spacing.xs }}
              >
                <TouchableOpacity
                  onPress={() => onOpenImage(uri)}
                  onLongPress={() => {
                    if (isReadOnly) return;
                    Alert.alert(`Remove Photo #${idx + 1}?`, "", [
                      { text: "Cancel", style: "cancel" },
                      {
                        text: "Remove",
                        style: "destructive",
                        onPress: () => {
                          const updated = [...list];
                          updated.splice(idx, 1);
                          if (setUnitValues) {
                            setUnitValues((prev) => ({
                              ...prev,
                              otherSitePhotos: updated,
                            }));
                          }
                        },
                      },
                    ]);
                  }}
                >
                  <Image
                    source={{ uri }}
                    style={{ width: 100, height: 100, borderRadius: radius.md }}
                  />
                  <AppText
                    style={[
                      styles.thumbCaption,
                      { textAlign: "center", marginTop: 2 },
                    ]}
                  >
                    Photo #{idx + 1}
                  </AppText>
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}

        {!isReadOnly && (
          <View style={{ marginTop: spacing.xs }}>
            <CustomImagePicker
              imageUri={undefined}
              onImageSelected={(pickedUri) => {
                if (setUnitValues) {
                  setUnitValues((prev) => ({
                    ...prev,
                    otherSitePhotos: [
                      ...(prev.otherSitePhotos ?? []),
                      pickedUri,
                    ],
                  }));
                }
              }}
              label="+ Add Photo"
            />
          </View>
        )}
      </Card>
    );
  };

  // ── SIM Swap 3-step Wizard rendering ──
  if (isSimSwap) {
    return (
      <>
        {renderStepIndicator()}

        {/* ── STEP 1: SIM Swap & Tenant Details ── */}
        {currentStep === 1 && (
          <Card>
            <AppText style={styles.cardTitle}>
              Step 1: SIM & Tenant Details
            </AppText>

            {/* CT Main Photo */}
            <AppText style={styles.imgLabel}>CT Main Photo *</AppText>
            {ctMainPhoto ? (
              <TouchableOpacity
                onPress={() => onOpenImage(ctMainPhoto)}
                onLongPress={() =>
                  Alert.alert("Replace CT main photo?", "", [
                    { text: "Cancel", style: "cancel" },
                    {
                      text: "Replace",
                      onPress: () => onUpdateCtMainPhoto?.(""),
                    },
                  ])
                }
              >
                <View style={styles.thumbContainer}>
                  <Image source={{ uri: ctMainPhoto }} style={styles.thumbLg} />
                  {isUploading("ctMain") && (
                    <View style={styles.uploadOverlay}>
                      <ActivityIndicator size="small" color="#fff" />
                      <AppText
                        style={{
                          color: "#fff",
                          fontSize: 10,
                          marginTop: 4,
                        }}
                      >
                        Saving…
                      </AppText>
                    </View>
                  )}
                </View>
                <AppText style={[styles.thumbCaption, { textAlign: "center" }]}>
                  Long-press to replace
                </AppText>
              </TouchableOpacity>
            ) : isUploading("ctMain") ? (
              <View style={styles.uploadingPlaceholder}>
                <ActivityIndicator size="small" color={colors.brand} />
                <AppText
                  style={{
                    color: colors.brand,
                    fontSize: 10,
                    marginTop: 6,
                  }}
                >
                  Uploading CT Main Photo…
                </AppText>
              </View>
            ) : (
              <>
                <CustomImagePicker
                  imageUri={undefined}
                  onImageSelected={handleCtMainPhotoPicked}
                  label="Upload CT Main Photo to unlock form"
                />
                <AppText
                  style={[
                    styles.muted,
                    { textAlign: "center", marginTop: spacing.xs },
                  ]}
                >
                  ⚠️ Upload a CT main photo to fill in SIM swap details.
                </AppText>
              </>
            )}

            {!!ctMainPhoto && (
              <>
                {/* SIM Pairs */}
                {Array.from({ length: site.numberOfSims }, (_, i) => {
                  const pair = pairs[i] ?? {};
                  return (
                    <View key={i} style={styles.entryUnit}>
                      <AppText style={styles.unitHeading}>SIM #{i + 1}</AppText>

                      {/* New SIM */}
                      {(() => {
                        const newSimKey = `simSwapPairs.${i}.newSerialNumber`;
                        const newSimErr = errors[newSimKey];
                        return (
                          <View style={{ marginBottom: spacing.md }}>
                            <AppText style={styles.dropdownLabel}>
                              New SIM serial numbers *
                            </AppText>
                            <Dropdown
                              style={[
                                styles.dropdown,
                                !!newSimErr && {
                                  borderColor: colors.danger,
                                  borderWidth: 1.5,
                                },
                              ]}
                              placeholderStyle={styles.dropdownPlaceholder}
                              selectedTextStyle={styles.dropdownSelectedText}
                              itemTextStyle={styles.dropdownItemText}
                              inputSearchStyle={styles.dropdownSearchInput}
                              data={simOptions}
                              search
                              maxHeight={300}
                              labelField="label"
                              valueField="value"
                              placeholder="Search SIM..."
                              searchPlaceholder="Search SIM..."
                              value={pair.newSerialNumber ?? ""}
                              onChange={(item) => {
                                clearFieldError(newSimKey);
                                onUpdateSimSwapPair(i, {
                                  newSerialNumber: item.value,
                                });
                              }}
                            />
                            {!!newSimErr && (
                              <AppText
                                style={{
                                  color: colors.danger,
                                  fontSize: 12,
                                  marginTop: 4,
                                }}
                              >
                                {newSimErr}
                              </AppText>
                            )}
                          </View>
                        );
                      })()}
                      <AppText style={styles.imgLabel}>New SIM image</AppText>
                      {pair.newSerialImage ? (
                        <TouchableOpacity
                          onPress={() => onOpenImage(pair.newSerialImage!)}
                          onLongPress={() =>
                            Alert.alert("Replace image?", "", [
                              { text: "Cancel", style: "cancel" },
                              {
                                text: "Replace",
                                onPress: () =>
                                  onUpdateSimSwapPair(i, {
                                    newSerialImage: undefined,
                                  }),
                              },
                            ])
                          }
                        >
                          <View style={styles.thumbContainer}>
                            <Image
                              source={{ uri: pair.newSerialImage }}
                              style={styles.thumbLg}
                            />
                            {ocrBusy === `simswap-new-${i}` && (
                              <View style={styles.ocrOverlay}>
                                <ActivityIndicator size="small" color="#fff" />
                              </View>
                            )}
                          </View>
                        </TouchableOpacity>
                      ) : (
                        <CustomImagePicker
                          imageUri={pair.newSerialImage}
                          onImageSelected={(uri) =>
                            handleSimSwapNewSerialImagePicked(i, uri)
                          }
                          label="Tap to add"
                        />
                      )}

                      {/* Old SIM */}
                      <Field
                        label="Old SIM serial number *"
                        value={pair.oldSerialNumber ?? ""}
                        error={errors[`simSwapPairs.${i}.oldSerialNumber`]}
                        onChangeText={(t) => {
                          clearFieldError(`simSwapPairs.${i}.oldSerialNumber`);
                          onUpdateSimSwapPair(i, { oldSerialNumber: t });
                        }}
                      />
                      <AppText style={styles.imgLabel}>Old SIM image</AppText>
                      {pair.oldSerialImage ? (
                        <TouchableOpacity
                          onPress={() => onOpenImage(pair.oldSerialImage!)}
                          onLongPress={() =>
                            Alert.alert("Replace image?", "", [
                              { text: "Cancel", style: "cancel" },
                              {
                                text: "Replace",
                                onPress: () =>
                                  onUpdateSimSwapPair(i, {
                                    oldSerialImage: undefined,
                                  }),
                              },
                            ])
                          }
                        >
                          <Image
                            source={{ uri: pair.oldSerialImage }}
                            style={styles.thumbLg}
                          />
                        </TouchableOpacity>
                      ) : (
                        <CustomImagePicker
                          imageUri={pair.oldSerialImage}
                          onImageSelected={(uri) =>
                            onUpdateSimSwapPair(i, { oldSerialImage: uri })
                          }
                          label="Tap to add"
                        />
                      )}
                    </View>
                  );
                })}

                {/* Site Type */}
                <View style={{ marginTop: spacing.md }}>
                  <PickerField
                    label="Site type *"
                    error={errors["simSwapSiteType"]}
                    value={
                      values.simSwapSiteType === "green_field"
                        ? "Green field"
                        : values.simSwapSiteType === "roof_top"
                          ? "Roof top"
                          : undefined
                    }
                    options={["Green field", "Roof top"]}
                    onChange={(val) => {
                      clearFieldError("simSwapSiteType");
                      onUpdateSimSwapField(
                        "simSwapSiteType",
                        val === "Green field" ? "green_field" : "roof_top",
                      );
                    }}
                  />
                </View>

                {/* Location Button */}
                <View style={{ marginTop: spacing.md }}>
                  <Button
                    title="Get current location"
                    variant="secondary"
                    onPress={onGetLocation}
                    loading={locationBusy}
                  />
                  {typeof values.simSwapLatitude === "number" &&
                    typeof values.simSwapLongitude === "number" && (
                      <AppText style={styles.locationText}>
                        Lat: {values.simSwapLatitude.toFixed(6)} | Lng:{" "}
                        {values.simSwapLongitude.toFixed(6)}
                      </AppText>
                    )}
                </View>

                {/* Meter Photo */}
                <AppText style={[styles.imgLabel, { marginTop: spacing.md }]}>
                  Meter Photo
                </AppText>
                {values.simSwapMeterPhoto ? (
                  <TouchableOpacity
                    onPress={() => onOpenImage(values.simSwapMeterPhoto!)}
                    onLongPress={() => {
                      Alert.alert("Replace meter photo?", "", [
                        { text: "Cancel", style: "cancel" },
                        {
                          text: "Replace",
                          onPress: () => onUpdateSimSwapMeterPhoto?.(""),
                        },
                      ]);
                    }}
                  >
                    <View style={styles.thumbContainer}>
                      <Image
                        source={{ uri: values.simSwapMeterPhoto }}
                        style={styles.thumbLg}
                      />
                      {isUploading("meter") && (
                        <View style={styles.uploadOverlay}>
                          <ActivityIndicator size="small" color="#fff" />
                          <AppText
                            style={{
                              color: "#fff",
                              fontSize: 10,
                              marginTop: 4,
                            }}
                          >
                            Saving…
                          </AppText>
                        </View>
                      )}
                    </View>
                    <AppText
                      style={[styles.thumbCaption, { textAlign: "center" }]}
                    >
                      Long-press to replace
                    </AppText>
                  </TouchableOpacity>
                ) : isUploading("meter") ? (
                  <View style={styles.uploadingPlaceholder}>
                    <ActivityIndicator size="small" color={colors.brand} />
                    <AppText
                      style={{
                        color: colors.brand,
                        fontSize: 10,
                        marginTop: 6,
                      }}
                    >
                      Uploading Meter Photo…
                    </AppText>
                  </View>
                ) : (
                  <CustomImagePicker
                    imageUri={undefined}
                    onImageSelected={handleMeterPhotoPicked}
                    label="Tap to add meter photo"
                  />
                )}

                {/* Tenant Details */}
                {site.numberOfTenants > 0 && (
                  <View
                    style={{
                      marginTop: spacing.md,
                      paddingTop: spacing.md,
                      borderTopWidth: 1,
                      borderTopColor: "#e2e8f0",
                    }}
                  >
                    <AppText
                      style={[styles.unitHeading, { marginBottom: spacing.sm }]}
                    >
                      Tenant Details
                    </AppText>
                    {Array.from({ length: site.numberOfTenants }, (_, i) => {
                      const tenantsList = values.simSwapTenants ?? [];
                      const tenant = tenantsList[i] ?? {};
                      const phasePhotos = tenant.ctPhasePhotos ?? ["", "", ""];

                      return (
                        <View
                          key={i}
                          style={[
                            styles.entryUnit,
                            {
                              backgroundColor: "#f8fafc",
                              padding: spacing.md,
                              borderRadius: 8,
                              marginBottom: spacing.md,
                            },
                          ]}
                        >
                          <AppText
                            style={[
                              styles.unitHeading,
                              { fontSize: 13, marginBottom: spacing.sm },
                            ]}
                          >
                            Tenant #{i + 1}
                          </AppText>

                          {/* Tenant name */}
                          <Field
                            label="Tenant name"
                            value={tenant.tenantName ?? ""}
                            placeholder="Enter tenant name"
                            onChangeText={(t) =>
                              onUpdateSimSwapTenant?.(i, { tenantName: t })
                            }
                          />

                          {/* CT capacity + phase photo per phase */}
                          {[1, 2, 3].map((phaseNum) => {
                            const capacities = tenant.tenantCtCapacities ?? [
                              "",
                              "",
                              "",
                            ];
                            const capValue = capacities[phaseNum - 1] ?? "";
                            const phasePhoto = phasePhotos[phaseNum - 1] ?? "";
                            const imageKey = `tenant-${i}-phase-${phaseNum - 1}`;
                            return (
                              <View
                                key={phaseNum}
                                style={{ marginTop: spacing.md }}
                              >
                                <PickerField
                                  label={`Tenant CT capacity phase #${phaseNum}`}
                                  value={capValue || undefined}
                                  options={["200x5", "150x5"]}
                                  onChange={(val) => {
                                    const nextCaps = [...capacities];
                                    nextCaps[phaseNum - 1] = val;
                                    onUpdateSimSwapTenant?.(i, {
                                      tenantCtCapacities: nextCaps,
                                    });
                                  }}
                                />
                                {/* Phase photo */}
                                <AppText
                                  style={[
                                    styles.imgLabel,
                                    { marginTop: spacing.sm },
                                  ]}
                                >
                                  CT Phase #{phaseNum} photo
                                </AppText>
                                {phasePhoto ? (
                                  <TouchableOpacity
                                    onPress={() => onOpenImage(phasePhoto)}
                                    onLongPress={() =>
                                      Alert.alert(
                                        `Replace Phase #${phaseNum} photo?`,
                                        "",
                                        [
                                          { text: "Cancel", style: "cancel" },
                                          {
                                            text: "Replace",
                                            onPress: () => {
                                              const nextPhotos = [
                                                ...phasePhotos,
                                              ];
                                              nextPhotos[phaseNum - 1] = "";
                                              onUpdateSimSwapTenant?.(i, {
                                                ctPhasePhotos: nextPhotos,
                                              });
                                            },
                                          },
                                        ],
                                      )
                                    }
                                  >
                                    <View style={styles.thumbContainer}>
                                      <Image
                                        source={{ uri: phasePhoto }}
                                        style={styles.thumbLg}
                                      />
                                      {isUploading(imageKey) && (
                                        <View style={styles.uploadOverlay}>
                                          <ActivityIndicator
                                            size="small"
                                            color="#fff"
                                          />
                                          <AppText
                                            style={{
                                              color: "#fff",
                                              fontSize: 10,
                                              marginTop: 4,
                                            }}
                                          >
                                            Saving…
                                          </AppText>
                                        </View>
                                      )}
                                    </View>
                                    <AppText
                                      style={[
                                        styles.thumbCaption,
                                        { textAlign: "center" },
                                      ]}
                                    >
                                      Long-press to replace
                                    </AppText>
                                  </TouchableOpacity>
                                ) : isUploading(imageKey) ? (
                                  <View style={styles.uploadingPlaceholder}>
                                    <ActivityIndicator
                                      size="small"
                                      color={colors.brand}
                                    />
                                    <AppText
                                      style={{
                                        color: colors.brand,
                                        fontSize: 10,
                                        marginTop: 6,
                                      }}
                                    >
                                      Uploading Phase #{phaseNum} photo…
                                    </AppText>
                                  </View>
                                ) : (
                                  <CustomImagePicker
                                    imageUri={undefined}
                                    onImageSelected={(uri) =>
                                      handleTenantPhasePhotoPicked(
                                        i,
                                        phaseNum - 1,
                                        uri,
                                      )
                                    }
                                    label={`Tap to add Phase #${phaseNum} photo`}
                                  />
                                )}
                              </View>
                            );
                          })}
                        </View>
                      );
                    })}
                  </View>
                )}

                {renderAssignedTenantsSection()}

                <View style={styles.stepNavRow}>
                  <Button
                    title="Save & Next: Smart Meter / CT Units →"
                    onPress={() => handleSaveAndNext(2)}
                    loading={stepSaving}
                    disabled={uploadingImages.size > 0}
                  />
                </View>
              </>
            )}
          </Card>
        )}

        {/* ── STEP 2: Smart Meter / CT Units ── */}
        {currentStep === 2 && (
          <>
            {/* Smart Meter / CT unit groups */}
            {renderUnitGroups(groups)}

            <View style={styles.stepNavRow}>
              <View style={{ flex: 1 }}>
                <Button
                  title="← Back"
                  variant="secondary"
                  onPress={() => setCurrentStep(1)}
                  disabled={stepSaving}
                />
              </View>
              <View style={{ flex: 2 }}>
                <Button
                  title="Save & Next: Materials →"
                  onPress={() => handleSaveAndNext(3)}
                  loading={stepSaving}
                  disabled={uploadingImages.size > 0}
                />
              </View>
            </View>
          </>
        )}

        {/* ── STEP 3: Material Details & Comments ── */}
        {currentStep === 3 && (
          <>
            {setUnitValues && (
              <MaterialDetails
                label="Material Details"
                value={values}
                setUnitValues={setUnitValues}
                styles={styles}
                colors={colors}
              />
            )}
            <CommentBox
              label="Comments"
              value={(values as any).simSwapComments ?? ""}
              onChange={(t) => {
                if (setUnitValues) {
                  setUnitValues((prev) => ({ ...prev, simSwapComments: t }));
                }
              }}
              styles={styles}
              colors={colors}
            />

            <View style={styles.stepNavRow}>
              <View style={{ flex: 1 }}>
                <Button
                  title="← Back"
                  variant="secondary"
                  onPress={() => setCurrentStep(2)}
                  disabled={stepSaving || saving}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Button
                  title="Save draft"
                  variant="secondary"
                  onPress={() => onSaveDraft(false)}
                  loading={saving || stepSaving}
                />
              </View>
              <View style={{ flex: 1.5 }}>
                <Button
                  title="Submit work"
                  onPress={validateAndSubmit}
                  loading={saving || stepSaving}
                />
              </View>
            </View>
          </>
        )}
      </>
    );
  }

  // ── Standard (Non-SIM Swap) Form rendering ──
  return (
    <>
      {groups.length === 0 && (
        <Card>
          <AppText style={styles.muted}>
            No field unit data is required for this scope. You can submit
            directly.
          </AppText>
        </Card>
      )}

      {renderUnitGroups(groups)}
      {renderAssignedTenantsSection()}
      {site.rmsScope === RmsScope.CCTV && renderCctvInstallationImages()}
      {renderOtherSitePhotos()}
    </>
  );
};

export default FieldEntryForm;
