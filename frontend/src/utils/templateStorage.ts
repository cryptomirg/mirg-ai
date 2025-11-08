import { db } from '../config/firebase';
import { collection, doc, getDoc, getDocs, setDoc, deleteDoc, query, orderBy, Timestamp } from 'firebase/firestore';

export interface ScriptTemplate {
  id: string;
  name: string;
  instructions: string;
  createdAt: string;
  lastUsed?: string;
}

/**
 * Get all templates for a user
 */
export const getAllTemplates = async (userId: string): Promise<ScriptTemplate[]> => {
  try {
    const templatesRef = collection(db, 'users', userId, 'scriptTemplates');
    const q = query(templatesRef, orderBy('lastUsed', 'desc'));
    const snapshot = await getDocs(q);
    
    return snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    } as ScriptTemplate));
  } catch (error) {
    console.error('Error fetching templates:', error);
    return [];
  }
};

/**
 * Save a new template
 */
export const saveTemplate = async (
  userId: string,
  name: string,
  instructions: string
): Promise<string> => {
  try {
    const templateId = `template_${Date.now()}`;
    const templateRef = doc(db, 'users', userId, 'scriptTemplates', templateId);
    
    const template: ScriptTemplate = {
      id: templateId,
      name,
      instructions,
      createdAt: new Date().toISOString(),
      lastUsed: new Date().toISOString()
    };
    
    await setDoc(templateRef, template);
    return templateId;
  } catch (error) {
    console.error('Error saving template:', error);
    throw new Error('Failed to save template');
  }
};

/**
 * Get a specific template
 */
export const getTemplate = async (
  userId: string,
  templateId: string
): Promise<ScriptTemplate | null> => {
  try {
    const templateRef = doc(db, 'users', userId, 'scriptTemplates', templateId);
    const snapshot = await getDoc(templateRef);
    
    if (snapshot.exists()) {
      return {
        id: snapshot.id,
        ...snapshot.data()
      } as ScriptTemplate;
    }
    return null;
  } catch (error) {
    console.error('Error fetching template:', error);
    return null;
  }
};

/**
 * Update template's last used timestamp
 */
export const markTemplateUsed = async (
  userId: string,
  templateId: string
): Promise<void> => {
  try {
    const templateRef = doc(db, 'users', userId, 'scriptTemplates', templateId);
    await setDoc(templateRef, {
      lastUsed: new Date().toISOString()
    }, { merge: true });
  } catch (error) {
    console.error('Error updating template usage:', error);
  }
};

/**
 * Delete a template
 */
export const deleteTemplate = async (
  userId: string,
  templateId: string
): Promise<void> => {
  try {
    const templateRef = doc(db, 'users', userId, 'scriptTemplates', templateId);
    await deleteDoc(templateRef);
  } catch (error) {
    console.error('Error deleting template:', error);
    throw new Error('Failed to delete template');
  }
};

/**
 * Update a template
 */
export const updateTemplate = async (
  userId: string,
  templateId: string,
  updates: Partial<Pick<ScriptTemplate, 'name' | 'instructions'>>
): Promise<void> => {
  try {
    const templateRef = doc(db, 'users', userId, 'scriptTemplates', templateId);
    await setDoc(templateRef, updates, { merge: true });
  } catch (error) {
    console.error('Error updating template:', error);
    throw new Error('Failed to update template');
  }
};

