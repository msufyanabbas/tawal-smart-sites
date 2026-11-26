import { Image, ScrollView, TouchableOpacity, View } from "react-native";
import { RouteProp } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";

import AppText from "../components/AppText";
import { Card } from "../components/ui";

import { SitesStackParamList } from "../navigation";
import {
  ImagedSerialTag,
  MeterLineDetails,
  AssignedTenantOnSiteDetails,
  RmsScope,
  Role,
  Site,
  SiteUnitsPayload,
} from "../types";
import { useAuth } from "../contexts/AuthContext";

import { colors, radius, spacing } from "../theme";
import { styles } from "../utils/Styles";

type Rt = RouteProp<SitesStackParamList, "SiteDetail">;

interface UnitGroup {
  key: keyof SiteUnitsPayload;
  label: string;
  count: number;
  needs: { serial: boolean; tag: boolean };
}

const relevantUnitGroups = (site: Site): UnitGroup[] => {
  const out: UnitGroup[] = [];
  if (site.rmsScope === RmsScope.RMS) {
    out.push({
      key: "rmsUnits",
      label: "RMS Units",
      count: site.numberOfRms,
      needs: { serial: true, tag: true },
    });
    out.push({
      key: "expanderUnits",
      label: "Expanders",
      count: site.numberOfExpanders,
      needs: { serial: true, tag: true },
    });
    out.push({
      key: "simCards",
      label: "SIM Cards",
      count: site.numberOfSims,
      needs: { serial: true, tag: false },
    });
    if (site.hasSmartLock) {
      out.push({
        key: "fenceLockUnits",
        label: "Fence Locks",
        count: site.numberOfFenceLocks,
        needs: { serial: true, tag: true },
      });
      out.push({
        key: "oduUnits",
        label: "ODUs",
        count: site.numberOfOdus,
        needs: { serial: true, tag: false },
      });
    }
    if (site.hasSmartMeter) {
      out.push({
        key: "smartMeterUnits",
        label: "Smart Meters",
        count: site.numberOfSmartMeters,
        needs: { serial: true, tag: true },
      });
      out.push({
        key: "ctSplitUnits",
        label: "CT Splits",
        count: site.numberOfCtSplits,
        needs: { serial: true, tag: true },
      });
    }
  } else if (site.rmsScope === RmsScope.SMART_LOCK) {
    out.push({
      key: "fenceLockUnits",
      label: "Fence Locks",
      count: site.numberOfFenceLocks,
      needs: { serial: true, tag: true },
    });
    out.push({
      key: "oduUnits",
      label: "ODUs",
      count: site.numberOfOdus,
      needs: { serial: true, tag: false },
    });
  } else if (site.rmsScope === RmsScope.SMART_METER) {
    out.push({
      key: "smartMeterUnits",
      label: "Smart Meters",
      count: site.numberOfSmartMeters,
      needs: { serial: true, tag: true },
    });
    out.push({
      key: "ctSplitUnits",
      label: "CT Splits",
      count: site.numberOfCtSplits,
      needs: { serial: true, tag: true },
    });
    out.push({
      key: "silboGatewayUnits",
      label: "Silbo Gateways",
      count: site.numberOfSilboGateways,
      needs: { serial: true, tag: true },
    });
    out.push({
      key: "simCards",
      label: "SIM Cards",
      count: site.numberOfSims,
      needs: { serial: true, tag: false },
    });
  } else if (site.rmsScope === RmsScope.SIM_SWAP) {
    if (site.hasSmartLock) {
      out.push({
        key: "fenceLockUnits",
        label: "Fence Locks",
        count: site.numberOfFenceLocks,
        needs: { serial: true, tag: true },
      });
      out.push({
        key: "oduUnits",
        label: "ODUs",
        count: site.numberOfOdus,
        needs: { serial: true, tag: false },
      });
    }
    if (site.hasSmartMeter) {
      out.push({
        key: "smartMeterUnits",
        label: "Smart Meters",
        count: site.numberOfSmartMeters,
        needs: { serial: true, tag: true },
      });
      out.push({
        key: "ctSplitUnits",
        label: "CT Splits",
        count: site.numberOfCtSplits,
        needs: { serial: true, tag: true },
      });
      out.push({
        key: "silboGatewayUnits",
        label: "Silbo Gateways",
        count: site.numberOfSilboGateways,
        needs: { serial: true, tag: true },
      });
    }
  } else if (site.rmsScope === RmsScope.CCTV) {
    out.push({
      key: "cctvCameraUnits",
      label: "CCTV Cameras",
      count: site.numberOfCameras,
      needs: { serial: true, tag: true },
    });
    out.push({
      key: "hardDiskUnits",
      label: "Hard Disks",
      count: site.numberOfHardDisks,
      needs: { serial: true, tag: true },
    });
    out.push({
      key: "nvrUnits",
      label: "NVRs",
      count: site.numberOfNvr,
      needs: { serial: true, tag: true },
    });
  } else if (site.rmsScope === RmsScope.LEGACY_POO_METER) {
    out.push({
      key: "smartMeterUnits",
      label: "Smart Meters",
      count: site.numberOfSmartMeters,
      needs: { serial: true, tag: true },
    });
    out.push({
      key: "ctSplitUnits",
      label: "CT Splits",
      count: site.numberOfCtSplits,
      needs: { serial: true, tag: true },
    });
  } else if (site.rmsScope === RmsScope.COLLOCATION_METER) {
    out.push({
      key: "smartMeterUnits",
      label: "Smart Meters",
      count: site.numberOfSmartMeters,
      needs: { serial: true, tag: true },
    });
    out.push({
      key: "ctSplitUnits",
      label: "CT Splits",
      count: site.numberOfCtSplits,
      needs: { serial: true, tag: true },
    });
    out.push({
      key: "fenceLockUnits",
      label: "Fence Locks",
      count: site.numberOfFenceLocks,
      needs: { serial: true, tag: true },
    });
    out.push({
      key: "oduUnits",
      label: "ODUs",
      count: site.numberOfOdus,
      needs: { serial: true, tag: false },
    });
  }
  return out;
};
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

const SUBMITTED_METER_SECTIONS = [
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

const SUBMITTED_PHASE_LINES = [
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

const SubmittedDataView: React.FC<{
  site: Site;
  onOpenImage: (uri: string) => void;
}> = ({ site, onOpenImage }) => {
  const { role } = useAuth();
  const canSeeItoc = role === Role.ADMIN || role === Role.MANAGER;
  const groups = relevantUnitGroups(site)
    .map((g) => ({
      ...g,
      units: ((site as any)[g.key] as ImagedSerialTag[] | undefined) ?? [],
    }))
    .filter((g) => g.units.length > 0);

  const isSimSwap = site.rmsScope === RmsScope.SIM_SWAP;
  const hasSimSwapPairs = isSimSwap && (site.simSwapPairs?.length ?? 0) > 0;
  const hasTenants = isSimSwap && (site.simSwapTenants?.length ?? 0) > 0;
  const hasSimSwapFields =
    isSimSwap &&
    (site.simSwapSiteType ||
      site.simSwapComments ||
      hasSimSwapPairs ||
      hasTenants);

  // Check if there are material details to show
  const hasMaterialDetails =
    site?.materials?.numberOfRms > 0 ||
    site?.materials?.numberOfExpanders > 0 ||
    site?.materials?.numberOfSims > 0 ||
    site?.materials?.numberOfFenceLocks > 0 ||
    site?.materials?.numberOfShelterLocks > 0 ||
    site?.materials?.numberOfOdus > 0 ||
    site?.materials?.numberOfSmartMeters > 0 ||
    site?.materials?.numberOfCtSplits > 0 ||
    site?.materials?.numberOfSilboGateways > 0;

  const hasComments = !!site.simSwapComments;
  const hasOtherPhotos = (site.otherSitePhotos?.length ?? 0) > 0;

  if (
    groups.length === 0 &&
    !hasSimSwapFields &&
    !hasMaterialDetails &&
    !hasComments &&
    !hasOtherPhotos
  ) {
    return (
      <Card>
        <AppText style={styles.muted}>
          The technician has not submitted any field data.
        </AppText>
      </Card>
    );
  }

  return (
    <>
      {/* Material Count */}
      {hasMaterialDetails && (
        <Card>
          <AppText style={styles.cardTitle}>Material Count</AppText>
          <View style={{ gap: spacing.sm }}>
            {site?.materials?.numberOfRms > 0 && (
              <View style={styles.dataRow}>
                <AppText style={styles.dataKey}>RMS</AppText>
                <AppText style={styles.dataVal}>
                  {String(site?.materials?.numberOfRms)}
                </AppText>
              </View>
            )}
            {site?.materials?.numberOfExpanders > 0 && (
              <View style={styles.dataRow}>
                <AppText style={styles.dataKey}>Expanders</AppText>
                <AppText style={styles.dataVal}>
                  {String(site?.materials?.numberOfExpanders)}
                </AppText>
              </View>
            )}
            {site?.materials?.numberOfSims > 0 && (
              <View style={styles.dataRow}>
                <AppText style={styles.dataKey}>SIMs</AppText>
                <AppText style={styles.dataVal}>
                  {String(site?.materials?.numberOfSims)}
                </AppText>
              </View>
            )}
            {site?.materials?.numberOfFenceLocks > 0 && (
              <View style={styles.dataRow}>
                <AppText style={styles.dataKey}>Fence Locks</AppText>
                <AppText style={styles.dataVal}>
                  {String(site?.materials?.numberOfFenceLocks)}
                </AppText>
              </View>
            )}
            {site?.materials?.numberOfShelterLocks > 0 && (
              <View style={styles.dataRow}>
                <AppText style={styles.dataKey}>Shelter Locks</AppText>
                <AppText style={styles.dataVal}>
                  {String(site?.materials?.numberOfShelterLocks)}
                </AppText>
              </View>
            )}
            {site?.materials?.numberOfOdus > 0 && (
              <View style={styles.dataRow}>
                <AppText style={styles.dataKey}>ODUs</AppText>
                <AppText style={styles.dataVal}>
                  {String(site?.materials?.numberOfOdus)}
                </AppText>
              </View>
            )}
            {site?.materials?.numberOfSmartMeters > 0 && (
              <View style={styles.dataRow}>
                <AppText style={styles.dataKey}>Smart Meters</AppText>
                <AppText style={styles.dataVal}>
                  {String(site?.materials?.numberOfSmartMeters)}
                </AppText>
              </View>
            )}
            {site?.materials?.numberOfCtSplits > 0 && (
              <View style={styles.dataRow}>
                <AppText style={styles.dataKey}>CT Splits</AppText>
                <AppText style={styles.dataVal}>
                  {String(site?.materials?.numberOfCtSplits)}
                </AppText>
              </View>
            )}
            {site?.materials?.numberOfSilboGateways > 0 && (
              <View style={styles.dataRow}>
                <AppText style={styles.dataKey}>Silbo Gateways</AppText>
                <AppText style={styles.dataVal}>
                  {String(site?.materials?.numberOfSilboGateways)}
                </AppText>
              </View>
            )}
          </View>
        </Card>
      )}

      {/* Comments */}
      {hasComments && (
        <Card>
          <AppText style={styles.cardTitle}>Comments</AppText>
          <AppText style={[styles.dataVal, { textAlign: "left" }]}>
            {site.simSwapComments}
          </AppText>
        </Card>
      )}

      {hasSimSwapFields && (
        <Card>
          <AppText style={styles.cardTitle}>SIM Swap Details</AppText>

          {/* CT Main Photo */}
          {!!site.simSwapCtMainPhoto && (
            <View style={{ marginBottom: spacing.sm }}>
              <AppText style={styles.dataKey}>CT Main Photo</AppText>
              <TouchableOpacity
                onPress={() => onOpenImage(site.simSwapCtMainPhoto!)}
                style={{ marginTop: spacing.xs }}
              >
                <Image
                  source={{ uri: site.simSwapCtMainPhoto }}
                  style={styles.thumbLg}
                />
              </TouchableOpacity>
            </View>
          )}

          {/* Meter Photo */}
          {!!site.simSwapMeterPhoto && (
            <View style={{ marginBottom: spacing.sm }}>
              <AppText style={styles.dataKey}>Meter Photo</AppText>
              <TouchableOpacity
                onPress={() => onOpenImage(site.simSwapMeterPhoto!)}
                style={{ marginTop: spacing.xs }}
              >
                <Image
                  source={{ uri: site.simSwapMeterPhoto }}
                  style={styles.thumbLg}
                />
              </TouchableOpacity>
            </View>
          )}

          {!!site.simSwapSiteType && (
            <View style={{ marginBottom: spacing.sm }}>
              <AppText style={styles.dataKey}>Site Type</AppText>
              <AppText style={[styles.dataVal, { textAlign: "left" }]}>
                {site.simSwapSiteType === "green_field"
                  ? "Green Field"
                  : "Roof Top"}
              </AppText>
            </View>
          )}

          {typeof site.simSwapLatitude === "number" &&
            typeof site.simSwapLongitude === "number" && (
              <View style={{ marginBottom: spacing.sm }}>
                <AppText style={styles.dataKey}>Location</AppText>
                <AppText style={[styles.dataVal, { textAlign: "left" }]}>
                  Lat: {site.simSwapLatitude.toFixed(6)} | Lng:{" "}
                  {site.simSwapLongitude.toFixed(6)}
                </AppText>
              </View>
            )}

          {site.simSwapTenants && site.simSwapTenants.length > 0 && (
            <View
              style={{
                marginTop: spacing.md,
                paddingTop: spacing.md,
                borderTopWidth: 1,
                borderTopColor: "#e2e8f0",
              }}
            >
              <AppText style={styles.cardTitle}>Tenant Details</AppText>
              {site.simSwapTenants.map((t, idx) => (
                <View
                  key={idx}
                  style={[
                    styles.dataUnit,
                    {
                      backgroundColor: "#f8fafc",
                      padding: spacing.md,
                      borderRadius: 8,
                      marginBottom: spacing.sm,
                    },
                  ]}
                >
                  <AppText
                    style={[
                      styles.unitHeading,
                      { fontSize: 13, marginBottom: spacing.xs },
                    ]}
                  >
                    Tenant #{idx + 1}
                  </AppText>
                  <View style={{ marginBottom: spacing.xs }}>
                    <AppText style={styles.dataKey}>Tenant Name</AppText>
                    <AppText style={[styles.dataVal, { textAlign: "left" }]}>
                      {t.tenantName || "Not specified"}
                    </AppText>
                  </View>
                  <View style={{ marginBottom: spacing.xs }}>
                    <AppText style={styles.dataKey}>Tenant CT Capacity</AppText>
                    {(() => {
                      const capacities = t.tenantCtCapacities ?? [];
                      const phasePhotos = t.ctPhasePhotos ?? [];
                      return [1, 2, 3].map((phaseNum) => (
                        <View
                          key={phaseNum}
                          style={{ marginBottom: spacing.sm }}
                        >
                          <AppText
                            style={[
                              styles.dataVal,
                              {
                                textAlign: "left",
                                fontSize: 13,
                                marginTop: spacing.xs / 2,
                              },
                            ]}
                          >
                            Phase #{phaseNum}:{" "}
                            {capacities[phaseNum - 1] || "Not specified"}
                          </AppText>
                          {!!phasePhotos[phaseNum - 1] && (
                            <TouchableOpacity
                              onPress={() =>
                                onOpenImage(phasePhotos[phaseNum - 1])
                              }
                              style={{ marginTop: spacing.xs }}
                            >
                              <Image
                                source={{ uri: phasePhotos[phaseNum - 1] }}
                                style={styles.thumbLg}
                              />
                              <AppText style={styles.thumbCaption}>
                                Phase #{phaseNum} photo
                              </AppText>
                            </TouchableOpacity>
                          )}
                        </View>
                      ));
                    })()}
                  </View>
                </View>
              ))}
            </View>
          )}

          {hasSimSwapPairs &&
            site.simSwapPairs!.map((pair, idx) => {
              const hasNew = !!pair.newSerialNumber || !!pair.newSerialImage;
              const hasOld = !!pair.oldSerialNumber || !!pair.oldSerialImage;
              return (
                <View key={idx} style={styles.dataUnit}>
                  <AppText style={styles.unitHeading}>
                    SIM Pair #{idx + 1}
                  </AppText>

                  {/* New SIM */}
                  <View style={{ marginTop: spacing.sm }}>
                    <AppText style={{ fontWeight: "600", marginBottom: 4 }}>
                      New SIM
                    </AppText>
                    {!hasNew ? (
                      <AppText style={styles.muted}>No data.</AppText>
                    ) : (
                      <>
                        {!!pair.newSerialNumber && (
                          <View style={styles.dataRow}>
                            <AppText style={styles.dataKey}>
                              Serial number
                            </AppText>
                            <AppText style={styles.dataVal}>
                              {pair.newSerialNumber}
                            </AppText>
                          </View>
                        )}
                        {!!pair.newSerialImage && (
                          <TouchableOpacity
                            onPress={() => onOpenImage(pair.newSerialImage!)}
                            style={{ marginTop: spacing.xs }}
                          >
                            <Image
                              source={{ uri: pair.newSerialImage }}
                              style={styles.thumbLg}
                            />
                            <AppText style={styles.imgLabel}>Image</AppText>
                          </TouchableOpacity>
                        )}
                      </>
                    )}
                  </View>

                  {/* Old SIM */}
                  <View style={{ marginTop: spacing.sm }}>
                    <AppText style={{ fontWeight: "600", marginBottom: 4 }}>
                      Old SIM
                    </AppText>
                    {!hasOld ? (
                      <AppText style={styles.muted}>No data.</AppText>
                    ) : (
                      <>
                        {!!pair.oldSerialNumber && (
                          <View style={styles.dataRow}>
                            <AppText style={styles.dataKey}>
                              Serial number
                            </AppText>
                            <AppText style={styles.dataVal}>
                              {pair.oldSerialNumber}
                            </AppText>
                          </View>
                        )}
                        {!!pair.oldSerialImage && (
                          <TouchableOpacity
                            onPress={() => onOpenImage(pair.oldSerialImage!)}
                            style={{ marginTop: spacing.xs }}
                          >
                            <Image
                              source={{ uri: pair.oldSerialImage }}
                              style={styles.thumbLg}
                            />
                            <AppText style={styles.imgLabel}>Image</AppText>
                          </TouchableOpacity>
                        )}
                      </>
                    )}
                  </View>
                </View>
              );
            })}
        </Card>
      )}
      {groups.map((g) => {
        const singular = g.label.endsWith("s") ? g.label.slice(0, -1) : g.label;
        return (
          <Card key={g.key}>
            <AppText style={styles.cardTitle}>
              {g.label} ({g.units.length})
            </AppText>
            {g.key === "smartMeterUnits" && !!site.smartMeterMainPhoto && (
              <View
                style={{
                  marginBottom: spacing.md,
                  paddingBottom: spacing.md,
                  borderBottomWidth: 1,
                  borderBottomColor: "#e2e8f0",
                }}
              >
                <AppText style={styles.imgLabel}>
                  Smart meter main photo
                </AppText>
                <TouchableOpacity
                  onPress={() => onOpenImage(site.smartMeterMainPhoto!)}
                >
                  <Image
                    source={{ uri: site.smartMeterMainPhoto }}
                    style={styles.thumbLg}
                  />
                  <AppText style={[styles.thumbCaption, { textAlign: "left" }]}>
                    Tap to view
                  </AppText>
                </TouchableOpacity>
              </View>
            )}
            {g.units.map((u, idx) => {
              const hasAny =
                !!u.serialNumber ||
                !!u.serialImage ||
                !!u.tagNumber ||
                !!u.tagImage;
              return (
                <View key={idx} style={styles.dataUnit}>
                  <AppText style={styles.unitHeading}>
                    {singular} #{idx + 1}
                  </AppText>
                  {!hasAny ? (
                    <AppText style={styles.muted}>No data submitted.</AppText>
                  ) : (
                    <>
                      {!!u.serialNumber && (
                        <View style={styles.dataRow}>
                          <AppText style={styles.dataKey}>
                            Serial number
                          </AppText>
                          <AppText style={styles.dataVal}>
                            {u.serialNumber}
                          </AppText>
                        </View>
                      )}
                      {!!u.tagNumber && (
                        <View style={styles.dataRow}>
                          <AppText style={styles.dataKey}>Tag number</AppText>
                          <AppText style={styles.dataVal}>
                            {u.tagNumber}
                          </AppText>
                        </View>
                      )}
                      <View style={styles.thumbRow}>
                        {!!u.serialImage && (
                          <TouchableOpacity
                            onPress={() => onOpenImage(u.serialImage!)}
                          >
                            <Image
                              source={{ uri: u.serialImage }}
                              style={styles.thumb}
                            />
                            <AppText style={styles.thumbCaption}>
                              Serial
                            </AppText>
                          </TouchableOpacity>
                        )}
                        {!!u.tagImage && (
                          <TouchableOpacity
                            onPress={() => onOpenImage(u.tagImage!)}
                          >
                            <Image
                              source={{ uri: u.tagImage }}
                              style={styles.thumb}
                            />
                            <AppText style={styles.thumbCaption}>Tag</AppText>
                          </TouchableOpacity>
                        )}
                      </View>
                    </>
                  )}
                </View>
              );
            })}
          </Card>
        );
      })}

      {/* Assigned Tenants on Site & Meter Details */}
      {(site.assignedTenantsOnSIteDetails?.length ?? 0) > 0 && (
        <Card>
          <AppText style={styles.cardTitle}>
            Assigned Tenants & Meter Details (
            {site.assignedTenantsOnSIteDetails!.length})
          </AppText>
          {site.assignedTenantsOnSIteDetails!.map((tenant, idx) => {
            const tenantLabel = tenant.tenantName
              ? `Tenant #${idx + 1} — ${tenant.tenantName}`
              : `Tenant #${idx + 1}`;
            const sm = emptyMeterLineDetails(tenant.smartMeterDetails);
            const mm = emptyMeterLineDetails(tenant.multiMeterDetails);
            const itoc = emptyMeterLineDetails(tenant.itocDetails);

            return (
              <View
                key={idx}
                style={{
                  backgroundColor: "#f8fafc",
                  borderRadius: radius.md,
                  padding: spacing.md,
                  marginBottom: spacing.md,
                  borderWidth: 1,
                  borderColor: "#e2e8f0",
                }}
              >
                <AppText
                  style={[
                    styles.unitHeading,
                    {
                      fontSize: 15,
                      color: colors.brand,
                      marginBottom: spacing.xs,
                    },
                  ]}
                >
                  {tenantLabel}
                </AppText>

                {/* Summary Table */}
                <View
                  style={{ marginTop: spacing.xs, marginBottom: spacing.md }}
                >
                  <AppText
                    style={[styles.dataKey, { marginBottom: spacing.xs }]}
                  >
                    Readings Summary Table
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
                            key={`vsh-${i}`}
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
                            key={`csh-${i}`}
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
                                style={{
                                  fontWeight: "bold",
                                  color: "#dc2626",
                                }}
                              >
                                R-{" "}
                              </AppText>
                              {cell.r || "-"}
                            </AppText>
                            <AppText style={{ fontSize: 11, marginBottom: 2 }}>
                              <AppText
                                style={{
                                  fontWeight: "bold",
                                  color: "#d97706",
                                }}
                              >
                                Y-{" "}
                              </AppText>
                              {cell.y || "-"}
                            </AppText>
                            <AppText style={{ fontSize: 11 }}>
                              <AppText
                                style={{
                                  fontWeight: "bold",
                                  color: "#2563eb",
                                }}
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

                {/* Meter Detail Sections (Smart Meter, Multi Meter, and ITOC if Admin/Manager) */}
                {SUBMITTED_METER_SECTIONS.filter(
                  (sec) => canSeeItoc || sec.key !== "itocDetails",
                ).map((sec) => {
                  const sectionData = emptyMeterLineDetails(tenant[sec.key]);
                  return (
                    <View
                      key={sec.key}
                      style={{
                        backgroundColor: "#ffffff",
                        borderRadius: radius.sm,
                        borderWidth: 1,
                        borderColor: "#e2e8f0",
                        padding: spacing.sm,
                        marginBottom: spacing.sm,
                      }}
                    >
                      <AppText
                        style={{
                          fontWeight: "bold",
                          color: colors.brand,
                          fontSize: 13,
                          marginBottom: spacing.xs,
                        }}
                      >
                        {sec.title}
                      </AppText>

                      {SUBMITTED_PHASE_LINES.map((line) => {
                        const vVal = sectionData[line.voltageKey];
                        const vImg = sectionData[line.voltageImageKey];
                        const cVal = sectionData[line.currentKey];
                        const cImg = sectionData[line.currentImageKey];

                        return (
                          <View
                            key={line.code}
                            style={{
                              borderTopWidth: 1,
                              borderTopColor: "#f1f5f9",
                              paddingTop: spacing.xs,
                              marginTop: spacing.xs,
                            }}
                          >
                            <View
                              style={{
                                flexDirection: "row",
                                alignItems: "center",
                                marginBottom: 2,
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
                                  fontSize: 12,
                                }}
                              >
                                {line.name} ({line.code})
                              </AppText>
                            </View>

                            <View style={styles.dataRow}>
                              <AppText style={styles.dataKey}>
                                {line.voltageLabel}
                              </AppText>
                              <AppText style={styles.dataVal}>
                                {vVal || "—"}
                              </AppText>
                            </View>
                            {!!vImg && (
                              <TouchableOpacity
                                onPress={() => onOpenImage(vImg)}
                                style={{ marginVertical: 4 }}
                              >
                                <Image
                                  source={{ uri: vImg }}
                                  style={styles.thumb}
                                />
                                <AppText style={styles.thumbCaption}>
                                  {line.name} Voltage
                                </AppText>
                              </TouchableOpacity>
                            )}

                            <View style={styles.dataRow}>
                              <AppText style={styles.dataKey}>
                                {line.currentLabel}
                              </AppText>
                              <AppText style={styles.dataVal}>
                                {cVal || "—"}
                              </AppText>
                            </View>
                            {!!cImg && (
                              <TouchableOpacity
                                onPress={() => onOpenImage(cImg)}
                                style={{ marginVertical: 4 }}
                              >
                                <Image
                                  source={{ uri: cImg }}
                                  style={styles.thumb}
                                />
                                <AppText style={styles.thumbCaption}>
                                  {line.name} Current
                                </AppText>
                              </TouchableOpacity>
                            )}
                          </View>
                        );
                      })}
                    </View>
                  );
                })}

                {/* Power Factor (iTOC) - Admin / Manager only */}
                {canSeeItoc && (
                  <View
                    style={{
                      backgroundColor: "#f0fdfa",
                      borderRadius: radius.sm,
                      borderWidth: 1,
                      borderColor: "#ccfbf1",
                      padding: spacing.sm,
                    }}
                  >
                    <AppText
                      style={{
                        fontWeight: "bold",
                        color: "#0f766e",
                        fontSize: 13,
                        marginBottom: spacing.xs,
                      }}
                    >
                      Power Factor (iTOC)
                    </AppText>
                    <View style={styles.dataRow}>
                      <AppText style={styles.dataKey}>Red Line (R-)</AppText>
                      <AppText style={styles.dataVal}>
                        {tenant.redLinePowerFactor || "—"}
                      </AppText>
                    </View>
                    <View style={styles.dataRow}>
                      <AppText style={styles.dataKey}>Yellow Line (Y-)</AppText>
                      <AppText style={styles.dataVal}>
                        {tenant.yellowLinePowerFactor || "—"}
                      </AppText>
                    </View>
                    <View style={styles.dataRow}>
                      <AppText style={styles.dataKey}>Blue Line (B-)</AppText>
                      <AppText style={styles.dataVal}>
                        {tenant.blueLinePowerFactor || "—"}
                      </AppText>
                    </View>
                  </View>
                )}
              </View>
            );
          })}
        </Card>
      )}
      {/* CCTV Site Installation Images */}
      {(site.rmsScope === RmsScope.CCTV ||
        !!site.cctvNvrPhoto ||
        !!site.cctvNvrMainBoxPhoto ||
        !!site.cctvCameraPhoto ||
        !!site.cctvHardDiskPhoto ||
        (site.cctvCameraPhotos && site.cctvCameraPhotos.length > 0) ||
        (site.cctvHardDiskPhotos && site.cctvHardDiskPhotos.length > 0) ||
        !!site.cctvFullSitePhoto) && (
        <Card>
          <AppText style={styles.cardTitle}>Site Installation Images</AppText>
          <View style={{ gap: spacing.md }}>
            {!!site.cctvNvrPhoto && (
              <View>
                <AppText style={styles.dataKey}>NVR Photo</AppText>
                <TouchableOpacity
                  onPress={() => onOpenImage(site.cctvNvrPhoto!)}
                  style={{ marginTop: spacing.xs }}
                >
                  <Image
                    source={{ uri: site.cctvNvrPhoto }}
                    style={styles.thumbLg}
                  />
                </TouchableOpacity>
              </View>
            )}
            {!!site.cctvNvrMainBoxPhoto && (
              <View>
                <AppText style={styles.dataKey}>NVR Main Box Photo</AppText>
                <TouchableOpacity
                  onPress={() => onOpenImage(site.cctvNvrMainBoxPhoto!)}
                  style={{ marginTop: spacing.xs }}
                >
                  <Image
                    source={{ uri: site.cctvNvrMainBoxPhoto }}
                    style={styles.thumbLg}
                  />
                </TouchableOpacity>
              </View>
            )}
            {(() => {
              const photos =
                site.cctvCameraPhotos && site.cctvCameraPhotos.length > 0
                  ? site.cctvCameraPhotos
                  : site.cctvCameraPhoto
                    ? [site.cctvCameraPhoto]
                    : [];
              return photos.map((url, idx) => {
                if (!url) return null;
                const label =
                  photos.length > 1
                    ? `CCTV Camera #${idx + 1} Photo`
                    : "CCTV Camera Photo";
                return (
                  <View key={`cctv-cam-sub-${idx}`}>
                    <AppText style={styles.dataKey}>{label}</AppText>
                    <TouchableOpacity
                      onPress={() => onOpenImage(url)}
                      style={{ marginTop: spacing.xs }}
                    >
                      <Image source={{ uri: url }} style={styles.thumbLg} />
                    </TouchableOpacity>
                  </View>
                );
              });
            })()}
            {(() => {
              const photos =
                site.cctvHardDiskPhotos && site.cctvHardDiskPhotos.length > 0
                  ? site.cctvHardDiskPhotos
                  : site.cctvHardDiskPhoto
                    ? [site.cctvHardDiskPhoto]
                    : [];
              return photos.map((url, idx) => {
                if (!url) return null;
                const label =
                  photos.length > 1
                    ? `Hard Disk #${idx + 1} Photo`
                    : "Hard Disk Photo";
                return (
                  <View key={`cctv-hd-sub-${idx}`}>
                    <AppText style={styles.dataKey}>{label}</AppText>
                    <TouchableOpacity
                      onPress={() => onOpenImage(url)}
                      style={{ marginTop: spacing.xs }}
                    >
                      <Image source={{ uri: url }} style={styles.thumbLg} />
                    </TouchableOpacity>
                  </View>
                );
              });
            })()}
            {!!site.cctvFullSitePhoto && (
              <View>
                <AppText style={styles.dataKey}>Full Site Photo</AppText>
                <TouchableOpacity
                  onPress={() => onOpenImage(site.cctvFullSitePhoto!)}
                  style={{ marginTop: spacing.xs }}
                >
                  <Image
                    source={{ uri: site.cctvFullSitePhoto }}
                    style={styles.thumbLg}
                  />
                </TouchableOpacity>
              </View>
            )}
          </View>
        </Card>
      )}
      {site.otherSitePhotos && site.otherSitePhotos.length > 0 && (
        <Card style={{ marginTop: spacing.md }}>
          <AppText style={styles.cardTitle}>Other Site Photos</AppText>
          <View
            style={{
              flexDirection: "row",
              flexWrap: "wrap",
              gap: spacing.sm,
              marginTop: spacing.xs,
            }}
          >
            {site.otherSitePhotos.map((url, idx) => (
              <View key={`sub-other-photo-${idx}`}>
                <TouchableOpacity
                  onPress={() => onOpenImage(url)}
                  style={{ marginTop: spacing.xs }}
                >
                  <Image source={{ uri: url }} style={styles.thumbLg} />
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
        </Card>
      )}
    </>
  );
};
export default SubmittedDataView;
