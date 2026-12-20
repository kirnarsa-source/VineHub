import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import type {User} from 'firebase/auth';
import {db, handleFirestoreError, OperationType} from './firebase';
import {
  formatCompactNumber,
  sanitizeFirestoreId,
  type VideoCommentItem,
  type VideoFormat,
  type VideoPlatform,
  type VineVideo,
} from '../types/video';

const MAX_TITLE = 140;
const MAX_DESC = 500;
const MAX_URL = 500;
const MAX_AUTHOR = 80;
const MAX_CAT = 40;
const MAX_COMMENT = 400;

export async function syncUserProfile(user: User): Promise<void> {
  const uid = sanitizeFirestoreId(user.uid);
  const path = `users/${uid}`;
  try {
    const ref = doc(db, 'users', uid);
    const snap = await getDoc(ref);
    const displayName = (user.displayName || 'Foydalanuvchi').trim().slice(0, MAX_AUTHOR);
    const photoUrl = (user.photoURL || '').trim().slice(0, MAX_URL);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid,
        displayName,
        photoUrl,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(
        ref,
        {
          displayName,
          photoUrl,
          updatedAt: serverTimestamp(),
        },
        {merge: true},
      );
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchCommunityVideos(maxItems = 40): Promise<VineVideo[]> {
  const path = 'videos';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(maxItems));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      const createdAtDate = data.createdAt?.toDate ? data.createdAt.toDate() : null;
      return {
        id: d.id,
        title: String(data.title || ''),
        author: String(data.ownerName || 'VineHub'),
        description: String(data.description || ''),
        platform: (data.platform || 'youtube') as VideoPlatform,
        format: (data.format || 'shorts') as VideoFormat,
        category: String(data.category || 'Top kulgu'),
        externalId: String(data.externalId || ''),
        sourceUrl: String(data.sourceUrl || ''),
        thumbnailUrl: String(data.thumbnailUrl || ''),
        duration: String(data.duration || '0:30'),
        views: 'Hamjamiyat',
        published: createdAtDate
          ? createdAtDate.toLocaleDateString('uz-UZ', {day: 'numeric', month: 'short'})
          : 'Yangi',
        likesCount: typeof data.likesCount === 'number' ? data.likesCount : 0,
        ownerId: String(data.ownerId || ''),
        isCommunity: true,
        createdAtMs: createdAtDate ? createdAtDate.getTime() : Date.now(),
      } satisfies VineVideo;
    });
  } catch (error) {
    console.warn('Community videos fetch fallback:', error);
    return [];
  }
}

export interface CreateCommunityVideoInput {
  user: User;
  title: string;
  description: string;
  platform: 'youtube' | 'instagram' | 'tiktok' | 'direct';
  format: VideoFormat;
  category: string;
  externalId: string;
  sourceUrl: string;
  thumbnailUrl: string;
  duration: string;
}

export async function createCommunityVideo(
  input: CreateCommunityVideoInput,
): Promise<VineVideo> {
  const docId = sanitizeFirestoreId(`cv_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`);
  const path = `videos/${docId}`;
  const ownerId = sanitizeFirestoreId(input.user.uid);
  const ownerName = (input.user.displayName || 'VineHub User').trim().slice(0, MAX_AUTHOR);
  const title = input.title.trim().slice(0, MAX_TITLE);
  const description = input.description.trim().slice(0, MAX_DESC);
  const category = input.category.trim().slice(0, MAX_CAT) || 'Top kulgu';
  const externalId = input.externalId.trim().slice(0, 120);
  const sourceUrl = input.sourceUrl.trim().slice(0, MAX_URL);
  const thumbnailUrl = input.thumbnailUrl.trim().slice(0, MAX_URL);
  const duration = input.duration.trim().slice(0, 20) || '0:30';

  try {
    await setDoc(doc(db, 'videos', docId), {
      ownerId,
      ownerName,
      title,
      description,
      platform: input.platform,
      format: input.format,
      category,
      externalId,
      sourceUrl,
      thumbnailUrl,
      duration,
      likesCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      id: docId,
      title,
      author: ownerName,
      description,
      platform: input.platform,
      format: input.format,
      category,
      externalId,
      sourceUrl,
      thumbnailUrl,
      duration,
      views: formatCompactNumber(0) + ' layk',
      published: 'Hozirgina',
      likesCount: 0,
      ownerId,
      isCommunity: true,
      createdAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteCommunityVideo(videoId: string): Promise<void> {
  const cleanId = sanitizeFirestoreId(videoId);
  const path = `videos/${cleanId}`;
  try {
    await deleteDoc(doc(db, 'videos', cleanId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function toggleCommunityLike(
  videoId: string,
  user: User,
  currentlyLiked: boolean,
): Promise<boolean> {
  const cleanVid = sanitizeFirestoreId(videoId);
  const cleanUid = sanitizeFirestoreId(user.uid);
  const path = `videos/${cleanVid}/likes/${cleanUid}`;
  try {
    const batch = writeBatch(db);
    const likeRef = doc(db, 'videos', cleanVid, 'likes', cleanUid);
    const videoRef = doc(db, 'videos', cleanVid);
    if (currentlyLiked) {
      batch.delete(likeRef);
      batch.update(videoRef, {
        likesCount: increment(-1),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(likeRef, {
        userId: cleanUid,
        createdAt: serverTimestamp(),
      });
      batch.update(videoRef, {
        likesCount: increment(1),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return !currentlyLiked;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchVideoComments(
  videoId: string,
  isCommunity: boolean,
): Promise<VideoCommentItem[]> {
  const cleanVid = sanitizeFirestoreId(videoId);
  const rootCol = isCommunity ? 'videos' : 'catalogComments';
  const path = `${rootCol}/${cleanVid}/comments`;
  try {
    const q = query(collection(db, rootCol, cleanVid, 'comments'), orderBy('createdAt', 'desc'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        userId: String(data.userId || ''),
        authorName: String(data.authorName || 'Mehmon'),
        authorPhoto: String(data.authorPhoto || ''),
        text: String(data.text || ''),
        createdAt: data.createdAt?.toDate ? data.createdAt.toDate() : null,
      };
    });
  } catch (error) {
    console.warn('Comments read fallback:', error);
    return [];
  }
}

export async function postVideoComment(
  videoId: string,
  isCommunity: boolean,
  user: User,
  text: string,
): Promise<VideoCommentItem> {
  const cleanVid = sanitizeFirestoreId(videoId);
  const cleanUid = sanitizeFirestoreId(user.uid);
  const rootCol = isCommunity ? 'videos' : 'catalogComments';
  const commentId = sanitizeFirestoreId(`c_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
  const path = `${rootCol}/${cleanVid}/comments/${commentId}`;
  const cleanText = text.trim().slice(0, MAX_COMMENT);
  const authorName = (user.displayName || 'Foydalanuvchi').trim().slice(0, MAX_AUTHOR);
  const authorPhoto = (user.photoURL || '').trim().slice(0, MAX_URL);

  try {
    await setDoc(doc(db, rootCol, cleanVid, 'comments', commentId), {
      userId: cleanUid,
      authorName,
      authorPhoto,
      text: cleanText,
      createdAt: serverTimestamp(),
    });
    return {
      id: commentId,
      userId: cleanUid,
      authorName,
      authorPhoto,
      text: cleanText,
      createdAt: new Date(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchUserSavedVideos(userId: string): Promise<VineVideo[]> {
  const cleanUid = sanitizeFirestoreId(userId);
  const path = `users/${cleanUid}/saved`;
  try {
    const q = query(collection(db, 'users', cleanUid, 'saved'), orderBy('createdAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.videoId || d.id),
        title: String(data.title || ''),
        author: String(data.author || 'VineHub'),
        platform: (data.platform || 'youtube') as VideoPlatform,
        format: (data.format || 'shorts') as VideoFormat,
        category: 'Saqlangan',
        externalId: String(data.externalId || ''),
        sourceUrl: String(data.sourceUrl || ''),
        thumbnailUrl: String(data.thumbnailUrl || ''),
        duration: String(data.duration || '0:30'),
        views: String(data.views || 'Saqlangan'),
        published: 'Saqlangan',
      };
    });
  } catch (error) {
    console.warn('Saved videos fetch fallback:', error);
    return [];
  }
}

export async function saveVideoToCloud(user: User, video: VineVideo): Promise<void> {
  const cleanUid = sanitizeFirestoreId(user.uid);
  const cleanVid = sanitizeFirestoreId(video.id);
  const path = `users/${cleanUid}/saved/${cleanVid}`;
  try {
    await setDoc(doc(db, 'users', cleanUid, 'saved', cleanVid), {
      userId: cleanUid,
      videoId: cleanVid,
      title: video.title.trim().slice(0, 160),
      author: video.author.trim().slice(0, 80),
      platform: video.platform,
      format: video.format,
      externalId: video.externalId.slice(0, 120),
      sourceUrl: video.sourceUrl.slice(0, MAX_URL),
      thumbnailUrl: video.thumbnailUrl.slice(0, MAX_URL),
      duration: video.duration.slice(0, 20),
      views: video.views.slice(0, 40),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function removeSavedVideoFromCloud(user: User, videoId: string): Promise<void> {
  const cleanUid = sanitizeFirestoreId(user.uid);
  const cleanVid = sanitizeFirestoreId(videoId);
  const path = `users/${cleanUid}/saved/${cleanVid}`;
  try {
    await deleteDoc(doc(db, 'users', cleanUid, 'saved', cleanVid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
