import { initializeApp } from 'firebase/app';
import { getAuth, signInWithPopup, GoogleAuthProvider, signOut } from 'firebase/auth';
import { getFirestore, serverTimestamp, collection, addDoc, getDocs, query, where, orderBy, doc, getDocFromServer, deleteDoc, updateDoc } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import { ExtractedQuestion } from './types';

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: any;
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData?.map(provider => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || []
    },
    operationType,
    path
  }
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export const signInWithGoogle = async () => {
  const provider = new GoogleAuthProvider();
  try {
    await signInWithPopup(auth, provider);
  } catch (err: any) {
    console.error('Login failed', err);
    if (err?.code === 'auth/unauthorized-domain') {
      throw new Error(`Firebase Auth Domain Error: You need to add this app's URL to your Firebase Console -> Authentication -> Settings -> Authorized Domains. Please add both the Development App URL and Shared App URL.`);
    }
    throw err;
  }
};

export const logoutUser = () => signOut(auth);

// Test Services
export interface SavedTest {
  id: string;
  userId: string;
  title: string;
  category?: string;
  questionsStringified: string;
  createdAt: any;
  questions?: ExtractedQuestion[]; // Decoded internally
  testType?: string;
}

export async function saveTest(userId: string, title: string, category: string, questions: ExtractedQuestion[], testType: string = 'paper_scanner') {
  const pathForWrite = 'tests';
  try {
    const docRef = await addDoc(collection(db, pathForWrite), {
      userId,
      title,
      category,
      questionsStringified: JSON.stringify(questions),
      createdAt: serverTimestamp(),
      testType
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, pathForWrite);
  }
}

export async function getSavedTests(userId: string): Promise<SavedTest[]> {
  const pathForList = 'tests';
  try {
    const q = query(
      collection(db, pathForList),
      where('userId', '==', userId),
      // createdAt ordering requires an index if combining where/orderBy, so we might sort client side to avoid index creation requirements manually.
    );
    const querySnapshot = await getDocs(q);
    const tests: SavedTest[] = [];
    querySnapshot.forEach((doc) => {
      const data = doc.data();
      let decodedQuestions: ExtractedQuestion[] | undefined = undefined;
      try {
        decodedQuestions = JSON.parse(data.questionsStringified);
      } catch (e) {}

      tests.push({
        id: doc.id,
        userId: data.userId,
        title: data.title,
        category: data.category,
        questionsStringified: data.questionsStringified,
        questions: decodedQuestions,
        createdAt: data.createdAt,
        testType: data.testType || 'paper_scanner'
      });
    });
    // Sort by createdAt descending locally
    return tests.sort((a, b) => {
       const timeA = a.createdAt?.toMillis ? a.createdAt.toMillis() : 0;
       const timeB = b.createdAt?.toMillis ? b.createdAt.toMillis() : 0;
       return timeB - timeA;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, pathForList);
    return [];
  }
}

export async function deleteTest(testId: string) {
  const pathForDelete = `tests/${testId}`;
  try {
    await deleteDoc(doc(db, 'tests', testId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, pathForDelete);
  }
}

export async function updateTestTitleAndCategory(testId: string, title?: string, category?: string) {
  const pathForUpdate = `tests/${testId}`;
  try {
    const changes: any = {};
    if (title !== undefined) changes.title = title;
    if (category !== undefined) changes.category = category;
    if (Object.keys(changes).length > 0) {
      await updateDoc(doc(db, 'tests', testId), changes);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, pathForUpdate);
  }
}

export async function updateTestType(testId: string, testType: string) {
  const pathForUpdate = `tests/${testId}`;
  try {
    await updateDoc(doc(db, 'tests', testId), { testType });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, pathForUpdate);
  }
}

export async function updateMultipleTestTypes(testIds: string[], testType: string) {
  try {
    const promises = testIds.map(testId => 
      updateDoc(doc(db, 'tests', testId), { testType })
    );
    await Promise.all(promises);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'tests (multiple)');
  }
}
