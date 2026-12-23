#include <bits/stdc++.h>
using namespace std;

int main() {
    int s;
    cin >> s;
    string g;
    if (s == 100) g = "A+";
    else if (s >= 95) g = "A";
    else if (s >= 90) g = "A-";
    else if (s >= 85) g = "B+";
    else if (s >= 80) g = "B";
    else if (s >= 75) g = "B-";
    else if (s >= 70) g = "C+";
    else if (s >= 65) g = "C";
    else if (s >= 60) g = "C-";
    else g = "F";
    cout << g << ' ' << (s >= 60 ? "PASS" : "FAIL") << '\n';
    return 0;
}
