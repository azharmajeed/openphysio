import { getSetting, setSetting } from "@openphysio/core";
import { db } from "../db";

/** Off-device recognition (the phone's cloud speech service) is allowed only when the user turned it on. Default off. */
export const loadOffDevice = () => getSetting(db, "voice.offDeviceRecognition");
export const chooseOffDevice = (on: boolean) => setSetting(db, "voice.offDeviceRecognition", on);
