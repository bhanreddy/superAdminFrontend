import { Redirect } from 'expo-router';
import { MEDICAL_LIST_ROUTE } from '../../../src/utils/medicalRoutes';

export default function MedicalIndex() {
  return <Redirect href={MEDICAL_LIST_ROUTE} />;
}
