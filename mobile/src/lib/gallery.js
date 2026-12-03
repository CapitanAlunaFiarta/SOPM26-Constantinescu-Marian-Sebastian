import { captureRef } from "react-native-view-shot";
import * as MediaLibrary from "expo-media-library/legacy";

export async function saveViewToGallery(viewRef) {
  try {
    const permission = await MediaLibrary.requestPermissionsAsync(true, ["photo"]);
    if (!permission.granted) return { status: "denied" };
    const uri = await captureRef(viewRef, { format: "png", quality: 1 });
    await MediaLibrary.saveToLibraryAsync(uri);
    return { status: "saved" };
  } catch {
    return { status: "error" };
  }
}
