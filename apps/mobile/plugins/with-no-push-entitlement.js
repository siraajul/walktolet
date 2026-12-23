const { withEntitlementsPlist } = require('expo/config-plugins');

/**
 * Drops the `aps-environment` entitlement from the iOS build.
 *
 * expo-notifications adds it because it can do remote push. This app only
 * schedules local notifications — alerts are matched in the app and fired on
 * the device — so the capability is claimed but never used.
 *
 * Claiming it is not free: a free Apple Developer account cannot provision
 * push, so Xcode refuses the build outright with "Provisioning Profile does
 * not support the Push Notifications capability". Since iOS testing here is
 * cable-install on personal devices, the entitlement costs a build and buys
 * nothing.
 *
 * Remove this plugin when server-side alerts land, because that is the point
 * at which push becomes real and a paid membership is needed anyway.
 */
module.exports = function withNoPushEntitlement(config) {
  return withEntitlementsPlist(config, (entitlements) => {
    delete entitlements.modResults['aps-environment'];
    return entitlements;
  });
};
