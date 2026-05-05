from flask import Flask, request, jsonify
from flask_cors import CORS
import pickle
import re
import nltk
from nltk.corpus import stopwords
from nltk.tokenize import word_tokenize
import warnings
warnings.filterwarnings('ignore')

app = Flask(__name__)
CORS(app, resources={r"/*": {"origins": "*"}},
     allow_headers=["Content-Type", "Authorization"],
     methods=["GET", "POST", "OPTIONS"])



# Download NLTK resources if needed
try:
    nltk.data.find('tokenizers/punkt_tab')
    nltk.data.find('corpora/stopwords')
except LookupError:
    nltk.download('punkt_tab')
    nltk.download('stopwords')

# Load the trained model and vectorizer
def load_model():
    with open('sentiment_model.pkl', 'rb') as f:
        data = pickle.load(f)
        return data['model'], data['vectorizer']

model, vectorizer = load_model()
stop_words = set(stopwords.words('english'))

def clean_text(text):
    """Clean and preprocess text data"""
    if not text:
        return ""
    
    # Convert to lowercase
    text = str(text).lower()
    
    # Remove URLs
    text = re.sub(r'http\S+|www\S+|https\S+', '', text, flags=re.MULTILINE)
    
    # Remove user mentions and hashtags
    text = re.sub(r'@\w+|#\w+', '', text)
    
    # Remove special characters and numbers
    text = re.sub(r'[^a-zA-Z\s]', '', text)
    
    # Tokenize
    tokens = word_tokenize(text)
    
    # Remove stopwords
    tokens = [word for word in tokens if word not in stop_words]
    
    # Join back to string
    return ' '.join(tokens)

@app.route('/health', methods=['GET'])
def health():
    """Health check endpoint"""
    return jsonify({
        'status': 'healthy',
        'model_loaded': model is not None,
        'vectorizer_loaded': vectorizer is not None
    })

@app.route('/api/predict', methods=['POST'])
def predict():
    """Predict sentiment for text"""
    try:
        # Get JSON data from request
        data = request.get_json()
        
        if not data:
            return jsonify({'error': 'No JSON data provided'}), 400
        
        # Extract text from payload
        text = data.get('text')
        
        if not text:
            return jsonify({'error': 'No text provided in payload'}), 400
        
        # Clean the text
        cleaned_text = clean_text(text)
        
        if not cleaned_text.strip():
            return jsonify({'error': 'Text is empty after cleaning'}), 400
        
        # Transform text to features
        features = vectorizer.transform([cleaned_text])
        
        # Predict sentiment
        prediction = model.predict(features)[0]
        
        # Get prediction probabilities if available
        try:
            probabilities = model.predict_proba(features)[0]
            classes = model.classes_
            confidence = float(max(probabilities))
        except:
            confidence = None
        
        # Return prediction
        response = {
            'text': text,
            'sentiment': prediction,
            'confidence': confidence
        }
        
        return jsonify(response), 200
    
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/batch_predict', methods=['POST'])
def batch_predict():
    """Predict sentiment for multiple texts"""
    try:
        # Get JSON data from request
        data = request.get_json()
        
        if not data:
            return jsonify({'error': 'No JSON data provided'}), 400
        
        # Extract texts from payload
        texts = data.get('texts')
        
        if not texts or not isinstance(texts, list):
            return jsonify({'error': 'No texts array provided in payload'}), 400
        
        if len(texts) == 0:
            return jsonify({'error': 'Texts array is empty'}), 400
        
        # Clean all texts
        cleaned_texts = [clean_text(text) for text in texts]
        
        # Filter out empty texts
        valid_indices = [i for i, text in enumerate(cleaned_texts) if text.strip()]
        valid_texts = [cleaned_texts[i] for i in valid_indices]
        
        if not valid_texts:
            return jsonify({'error': 'All texts are empty after cleaning'}), 400
        
        # Transform texts to features
        features = vectorizer.transform(valid_texts)
        
        # Predict sentiments
        predictions = model.predict(features)
        
        # Get prediction probabilities if available
        try:
            probabilities = model.predict_proba(features)
            confidences = [float(max(prob)) for prob in probabilities]
        except:
            confidences = [None] * len(predictions)
        
        # Build response
        results = []
        pred_idx = 0
        for i, text in enumerate(texts):
            if i in valid_indices:
                results.append({
                    'text': text,
                    'sentiment': predictions[pred_idx],
                    'confidence': confidences[pred_idx]
                })
                pred_idx += 1
            else:
                results.append({
                    'text': text,
                    'sentiment': None,
                    'confidence': None,
                    'error': 'Text is empty after cleaning'
                })
        
        return jsonify({'results': results}), 200
    
    except Exception as e:
        return jsonify({'error': str(e)}), 500

if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=5000)
