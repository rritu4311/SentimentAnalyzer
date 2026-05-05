import pandas as pd
import numpy as np
import re
import pickle
from sklearn.model_selection import train_test_split
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.naive_bayes import MultinomialNB
from sklearn.svm import LinearSVC
from sklearn.metrics import classification_report, confusion_matrix, accuracy_score
import nltk
from nltk.corpus import stopwords
from nltk.tokenize import word_tokenize
import warnings
warnings.filterwarnings('ignore')

# Download NLTK resources
try:
    nltk.data.find('tokenizers/punkt_tab')
    nltk.data.find('corpora/stopwords')
except LookupError:
    nltk.download('punkt_tab')
    nltk.download('stopwords')

class SentimentAnalyzer:
    def __init__(self):
        self.vectorizer = None
        self.model = None
        self.stop_words = set(stopwords.words('english'))
    
    def clean_text(self, text):
        """Clean and preprocess text data"""
        if pd.isna(text):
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
        tokens = [word for word in tokens if word not in self.stop_words]
        
        # Join back to string
        return ' '.join(tokens)
    
    def load_data(self, filepath):
        """Load and prepare the dataset"""
        print(f"Loading data from {filepath}...")
        
        # Try different encodings
        encodings = ['utf-8', 'latin-1', 'cp1252', 'iso-8859-1']
        df = None
        
        for encoding in encodings:
            try:
                df = pd.read_csv(filepath, encoding=encoding)
                print(f"Successfully loaded with encoding: {encoding}")
                break
            except UnicodeDecodeError:
                continue
        
        if df is None:
            raise ValueError("Could not read file with any common encoding")
        
        # Clean the text column
        print("Cleaning text data...")
        df['cleaned_text'] = df['text'].apply(self.clean_text)
        
        # Remove rows with empty cleaned text
        df = df[df['cleaned_text'].str.strip() != '']
        
        print(f"Dataset shape after cleaning: {df.shape}")
        print(f"Sentiment distribution:\n{df['sentiment'].value_counts()}")
        
        return df
    
    def prepare_features(self, df):
        """Convert text to TF-IDF features"""
        print("Creating TF-IDF features...")
        self.vectorizer = TfidfVectorizer(max_features=5000, ngram_range=(1, 2))
        X = self.vectorizer.fit_transform(df['cleaned_text'])
        y = df['sentiment']
        
        return X, y
    
    def train_model(self, X, y, model_type='logistic'):
        """Train the sentiment classifier"""
        print(f"Training {model_type} model...")
        
        # Split data
        X_train, X_test, y_train, y_test = train_test_split(
            X, y, test_size=0.2, random_state=42, stratify=y
        )
        
        # Select model
        if model_type == 'logistic':
            self.model = LogisticRegression(max_iter=1000, random_state=42)
        elif model_type == 'naive_bayes':
            self.model = MultinomialNB()
        elif model_type == 'svm':
            self.model = LinearSVC(random_state=42, max_iter=1000)
        else:
            raise ValueError("Invalid model type. Choose: logistic, naive_bayes, or svm")
        
        # Train
        self.model.fit(X_train, y_train)
        
        # Evaluate
        y_pred = self.model.predict(X_test)
        
        print("\n=== Model Evaluation ===")
        print(f"Accuracy: {accuracy_score(y_test, y_pred):.4f}")
        print("\nClassification Report:")
        print(classification_report(y_test, y_pred))
        print("\nConfusion Matrix:")
        print(confusion_matrix(y_test, y_pred))
        
        return X_train, X_test, y_train, y_test
    
    def predict(self, text):
        """Predict sentiment for new text"""
        if self.model is None or self.vectorizer is None:
            raise ValueError("Model not trained. Call train_model first.")
        
        cleaned = self.clean_text(text)
        features = self.vectorizer.transform([cleaned])
        prediction = self.model.predict(features)[0]
        
        return prediction
    
    def save_model(self, filepath='sentiment_model.pkl'):
        """Save the trained model and vectorizer"""
        with open(filepath, 'wb') as f:
            pickle.dump({
                'model': self.model,
                'vectorizer': self.vectorizer
            }, f)
        print(f"Model saved to {filepath}")
    
    def load_model(self, filepath='sentiment_model.pkl'):
        """Load a trained model"""
        with open(filepath, 'rb') as f:
            data = pickle.load(f)
            self.model = data['model']
            self.vectorizer = data['vectorizer']
        print(f"Model loaded from {filepath}")

def main():
    # Initialize analyzer
    analyzer = SentimentAnalyzer()
    
    # Load data
    df = analyzer.load_data('test.csv')
    
    # Prepare features
    X, y = analyzer.prepare_features(df)
    
    # Train different models and compare
    print("\n" + "="*50)
    print("Testing different models...")
    print("="*50)
    
    models = ['logistic', 'naive_bayes', 'svm']
    best_accuracy = 0
    best_model = None
    
    for model_type in models:
        print(f"\n{'='*50}")
        print(f"Training {model_type.upper()} model")
        print('='*50)
        X_train, X_test, y_train, y_test = analyzer.train_model(X, y, model_type)
        
        # Get accuracy
        y_pred = analyzer.model.predict(X_test)
        accuracy = accuracy_score(y_test, y_pred)
        
        if accuracy > best_accuracy:
            best_accuracy = accuracy
            best_model = model_type
    
    # Retrain best model on full dataset
    print(f"\n{'='*50}")
    print(f"Best model: {best_model.upper()} with accuracy: {best_accuracy:.4f}")
    print("Retraining on full dataset...")
    print('='*50)
    
    analyzer.train_model(X, y, best_model)
    
    # Save the best model
    analyzer.save_model('sentiment_model.pkl')
    
    # Test predictions
    print("\n" + "="*50)
    print("Testing predictions on sample texts...")
    print("="*50)
    
    test_texts = [
        "I love this product! It's amazing!",
        "This is terrible and I hate it.",
        "It's okay, nothing special.",
        "Best day ever! So happy!",
        "Really disappointed with the service."
    ]
    
    for text in test_texts:
        prediction = analyzer.predict(text)
        print(f"Text: '{text}' -> Sentiment: {prediction}")

if __name__ == "__main__":
    main()
