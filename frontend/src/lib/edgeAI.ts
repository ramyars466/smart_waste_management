import * as mobilenet from '@tensorflow-models/mobilenet';
import '@tensorflow/tfjs'; // Import tfjs for side effects

let model: mobilenet.MobileNet | null = null;
let isInitializing = false;

// Pre-load the model in the background
export async function initEdgeAI() {
  if (model || isInitializing) return;
  isInitializing = true;
  try {
    console.log("Loading Edge AI MobileNet model...");
    model = await mobilenet.load({
      version: 2,
      alpha: 1.0,
    });
    console.log("Edge AI Model loaded successfully!");
  } catch (error) {
    console.error("Failed to load Edge AI model:", error);
  } finally {
    isInitializing = false;
  }
}

// Predict using local browser AI
export async function predictLocal(imgElement: HTMLImageElement | HTMLVideoElement): Promise<mobilenet.className[]> {
  if (!model) {
    await initEdgeAI();
  }
  
  if (!model) {
    throw new Error("Edge AI Model failed to load");
  }

  const predictions = await model.classify(imgElement, 3);
  return predictions;
}

// Map ImageNet classes to our standard waste categories
export function mapImageNetToWasteCategory(className: string): { category: string, label: string, advice: string, isWaste: boolean } {
  const lower = className.toLowerCase();
  
  // Basic heuristics for mapping 1000 imagenet classes to waste
  if (lower.includes('bottle') || lower.includes('jug') || lower.includes('cup') || lower.includes('can') || lower.includes('bucket')) {
    if (lower.includes('glass')) return { category: 'recyclable', label: 'Glass Container', advice: 'Rinse thoroughly. Place in recycling.', isWaste: true };
    return { category: 'recyclable', label: 'Plastic/Metal Container', advice: 'Rinse, crush to save space, and recycle.', isWaste: true };
  }
  
  if (lower.includes('box') || lower.includes('carton') || lower.includes('envelope') || lower.includes('paper')) {
    return { category: 'recyclable', label: 'Cardboard/Paper', advice: 'Flatten completely. Keep dry.', isWaste: true };
  }
  
  if (lower.includes('apple') || lower.includes('banana') || lower.includes('orange') || lower.includes('fruit') || lower.includes('food')) {
    return { category: 'organic', label: 'Organic Waste', advice: 'Place in the green compost/organic bin.', isWaste: true };
  }
  
  if (lower.includes('laptop') || lower.includes('phone') || lower.includes('computer') || lower.includes('monitor') || lower.includes('mouse')) {
    return { category: 'ewaste', label: 'Electronic Waste', advice: 'Do not throw in general trash! Take to E-Waste center.', isWaste: true };
  }
  
  if (lower.includes('battery') || lower.includes('syringe')) {
    return { category: 'hazardous', label: 'Hazardous Waste', advice: 'Dangerous! Take to specialized hazardous waste facility.', isWaste: true };
  }

  // If it's a random object (dog, car, chair), we can either say it's trash or not waste.
  return { category: 'general', label: className.split(',')[0], advice: 'General general waste or non-waste item.', isWaste: false };
}
