-- Create Profiles table
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid REFERENCES auth.users ON DELETE CASCADE PRIMARY KEY,
  username TEXT UNIQUE,
  profile_picture TEXT,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Create Books table
CREATE TABLE IF NOT EXISTS public.books (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT,
  cover_image_url TEXT,
  owner_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Create Recipes table
CREATE TABLE IF NOT EXISTS public.recipes (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  book_id uuid REFERENCES public.books(id) ON DELETE CASCADE NOT NULL,
  title TEXT NOT NULL,
  ingredients JSONB NOT NULL DEFAULT '[]',
  instructions TEXT NOT NULL,
  prep_time TEXT,
  difficulty TEXT,
  media_urls TEXT[] DEFAULT '{}',
  source_type TEXT,
  source_url TEXT,
  is_favorite BOOLEAN DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Enable Row Level Security and Create Policies
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.books ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recipes ENABLE ROW LEVEL SECURITY;

-- Profiles: Users can only read and update their own profile
CREATE POLICY "Users can view own profile" ON public.profiles
  FOR SELECT USING (auth.uid() = id);

CREATE POLICY "Users can update own profile" ON public.profiles
  FOR UPDATE USING (auth.uid() = id);

-- Books: Users can only see/edit books they own
CREATE POLICY "Users can view own books" ON public.books
  FOR SELECT USING (auth.uid() = owner_id);

CREATE POLICY "Users can create own books" ON public.books
  FOR INSERT WITH CHECK (auth.uid() = owner_id);

CREATE POLICY "Users can update own books" ON public.books
  FOR UPDATE USING (auth.uid() = owner_id);

CREATE POLICY "Users can delete own books" ON public.books
  FOR DELETE USING (auth.uid() = owner_id);

-- Recipes: Users can only see/edit recipes in books they own
CREATE POLICY "Users can view recipes in their books" ON public.recipes
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.books
      WHERE books.id = recipes.book_id
      AND books.owner_id = auth.uid()
    )
  );

CREATE POLICY "Users can insert into their books" ON public.recipes
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.books
      WHERE books.id = recipes.book_id
      AND books.owner_id = auth.uid()
    )
  );

CREATE POLICY "Users can update recipes in their books" ON public.recipes
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.books
      WHERE books.id = recipes.book_id
      AND books.owner_id = auth.uid()
    )
  );

CREATE POLICY "Users can delete recipes in their books" ON public.recipes
  FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM public.books
      WHERE books.id = recipes.book_id
      AND books.owner_id = auth.uid()
    )
  );

-- Indexes for performance
CREATE INDEX idx_books_owner ON public.books(owner_id);
CREATE INDEX idx_recipes_book ON public.recipes(book_id);
CREATE INDEX idx_profiles_username ON public.profiles(username);
