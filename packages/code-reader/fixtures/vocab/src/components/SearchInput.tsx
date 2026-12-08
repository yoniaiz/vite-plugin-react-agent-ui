import { forwardRef } from "react";

export interface SearchInputProps {
  placeholder?: string;
  onSearch: (query: string) => void;
}

export const SearchInput = forwardRef<HTMLInputElement, SearchInputProps>(function SearchInput({ placeholder, onSearch }, ref) {
  return <input ref={ref} placeholder={placeholder} onChange={(e) => onSearch(e.currentTarget.value)} />;
});
