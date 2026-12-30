import * as ImagePicker from 'expo-image-picker';

/**
 * Réglages communs à tous les choix de photo. Sans « Compatible », un iPhone
 * renvoie du HEIC, refusé par le serveur et illisible sur Android et le web.
 */
export const PHOTO_PICKER_OPTIONS: ImagePicker.ImagePickerOptions = {
  mediaTypes: ['images'],
  quality: 0.8,
  preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
};
