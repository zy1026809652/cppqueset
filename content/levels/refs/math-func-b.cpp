#include <bits/stdc++.h>
using namespace std;

double dist(double x1, double y1, double x2, double y2) {
    double dx = x1 - x2, dy = y1 - y2;
    return sqrt(dx * dx + dy * dy);
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    double x1, y1, x2, y2, x3, y3;
    cin >> x1 >> y1 >> x2 >> y2 >> x3 >> y3;
    double a = dist(x1, y1, x2, y2);
    double b = dist(x2, y2, x3, y3);
    double c = dist(x3, y3, x1, y1);
    double peri = a + b + c;
    double p = peri / 2.0;
    double val = p * (p - a) * (p - b) * (p - c);
    if (val < 0.0) val = 0.0;
    double area = sqrt(val);
    cout << fixed << setprecision(3) << peri << ' ' << area << '\n';
    return 0;
}
